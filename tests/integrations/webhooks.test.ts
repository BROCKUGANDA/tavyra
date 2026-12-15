import "../integrations/setup";
import { createHmac, randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { attemptOutboundDelivery, handleInboundWebhook, hashSecret, newWebhookSecret, queueOutboundDelivery } from "@/lib/integrations/webhooks";

let outboundServer: Server;
let outboundBase = "";
let outboundRequests = 0;

beforeAll(async () => {
  outboundServer = createServer((request, response) => {
    outboundRequests += 1;
    response.writeHead(request.url === "/failure" ? 503 : 200, { "content-type": "application/json" });
    response.end(JSON.stringify({ ok: request.url !== "/failure" }));
  });
  await new Promise<void>((resolve) => outboundServer.listen(0, "127.0.0.1", resolve));
  outboundBase = `http://127.0.0.1:${(outboundServer.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => outboundServer.close(() => resolve()));
});

async function seedEndpoint(provider: string, tenantId: string) {
  const secret = newWebhookSecret();
  const row = await db.webhookEndpoint.create({
    data: { provider, tenantId, secretHash: hashSecret(secret) },
  });
  return { row, secret };
}

function signedBody(secret: string, body: string, timestamp: number) {
  return {
    signature: `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`,
    timestamp: String(timestamp),
  };
}

describe("webhook gateway", () => {
  it("verifies, persists and publishes valid inbound webhooks", async () => {
    const { row, secret } = await seedEndpoint("prov-verify", "tenant-wh");
    const body = JSON.stringify({ event_id: "wh-1", event_type: "workorder.updated", subject: "ext:1", data: {} });
    const { signature, timestamp } = signedBody(secret, body, Math.floor(Date.now() / 1000));
    const result = await handleInboundWebhook(row.id, body, signature, timestamp, secret);
    expect(result.status).toBe("verified");
    const published = await db.integrationEvent.findFirst({ where: { tenantId: "tenant-wh", subject: "ext:1" } });
    // Tenant resolves from the endpoint registration, never the payload.
    expect(published?.tenantId).toBe("tenant-wh");
  });

  it("dedupes replays of the same event_id", async () => {
    const { row, secret } = await seedEndpoint("prov-dupe", "tenant-wh");
    const body = JSON.stringify({ event_id: "wh-dupe", event_type: "workorder.updated", subject: "ext:2", data: {} });
    const { signature, timestamp } = signedBody(secret, body, Math.floor(Date.now() / 1000));
    expect((await handleInboundWebhook(row.id, body, signature, timestamp, secret)).status).toBe("verified");
    const replay = await handleInboundWebhook(row.id, body, signature, timestamp, secret);
    expect(replay).toMatchObject({ status: "duplicate" });
  });

  it("dedupes concurrent deliveries before publishing duplicate events", async () => {
    const tenantId = `tenant-wh-race-${randomUUID()}`;
    const { row, secret } = await seedEndpoint("prov-race", tenantId);
    const eventId = `wh-race-${randomUUID()}`;
    const body = JSON.stringify({ event_id: eventId, event_type: "workorder.updated", subject: "ext:race", data: {} });
    const { signature, timestamp } = signedBody(secret, body, Math.floor(Date.now() / 1000));

    const results = await Promise.all([
      handleInboundWebhook(row.id, body, signature, timestamp, secret),
      handleInboundWebhook(row.id, body, signature, timestamp, secret),
    ]);
    expect(results.every((result) => result.status === "verified" || result.status === "duplicate")).toBe(true);
    expect(results.some((result) => result.status === "verified")).toBe(true);
    expect(await db.webhookDelivery.count({ where: { tenantId, direction: "inbound", eventId } })).toBe(1);
    expect(await db.integrationEvent.count({ where: { tenantId, subject: "ext:race" } })).toBe(1);
  });

  it("rejects bad signatures, stale timestamps and bad schemas", async () => {
    const { row, secret } = await seedEndpoint("prov-reject", "tenant-wh");
    const now = Math.floor(Date.now() / 1000);
    const body = JSON.stringify({ event_id: "wh-bad", event_type: "x", subject: "s", data: {} });
    const good = signedBody(secret, body, now);
    expect((await handleInboundWebhook(row.id, body, "sha256=wrong", good.timestamp, secret)).status).toBe("rejected");
    expect((await handleInboundWebhook(row.id, body, good.signature, String(now - 3600), secret)).status).toBe("rejected");
    expect((await handleInboundWebhook(row.id, "not json", good.signature, good.timestamp, secret)).status).toBe("rejected");
    expect((await handleInboundWebhook(row.id, body, good.signature, good.timestamp, "wrong-secret")).status).toBe("rejected");
  });

  it("rate limits unauthenticated webhook ingress before reading request bodies", async () => {
    const { POST } = await import("@/app/api/webhooks/inbound/[endpointId]/route");
    const { clearRateLimits } = await import("@/lib/server-rate-limit");
    await clearRateLimits();
    let response: Response | undefined;
    for (let attempt = 0; attempt <= 300; attempt += 1) {
      response = await POST(new Request("http://localhost/api/webhooks/inbound/missing-endpoint", {
        method: "POST",
        headers: { "x-real-ip": "198.51.100.28", "x-forwarded-for": "203.0.113.88", "content-type": "application/json" },
        body: "{}",
      }), { params: Promise.resolve({ endpointId: "missing-endpoint" }) });
    }
    expect(response?.status).toBe(429);
    expect(response?.headers.get("retry-after")).toBe("60");
    expect(await db.webhookDelivery.count({ where: { target: "missing-endpoint" } })).toBe(0);
  }, 15_000);

  it("allows one outbound attempt per delivery and never resends a delivered row", async () => {
    const before = outboundRequests;
    const delivery = await queueOutboundDelivery({
      tenantId: `tenant-out-${randomUUID()}`,
      url: `${outboundBase}/success`,
      secret: "test-secret",
      eventId: randomUUID(),
      payload: { kind: "test" },
    });
    const results = await Promise.all([
      attemptOutboundDelivery(delivery.id, `${outboundBase}/success`, "test-secret", { kind: "test" }),
      attemptOutboundDelivery(delivery.id, `${outboundBase}/success`, "test-secret", { kind: "test" }),
    ]);

    expect(results.filter((result) => result.delivered)).toHaveLength(1);
    expect(outboundRequests - before).toBe(1);
    expect((await db.webhookDelivery.findUniqueOrThrow({ where: { id: delivery.id } })).attempts).toBe(1);
    expect((await attemptOutboundDelivery(delivery.id, `${outboundBase}/success`, "test-secret", { kind: "test" })).delivered).toBe(false);
    expect(outboundRequests - before).toBe(1);
  });

  it("uses increasing backoff and suspends a repeatedly failing delivery", async () => {
    const before = outboundRequests;
    const delivery = await queueOutboundDelivery({
      tenantId: `tenant-fail-${randomUUID()}`,
      url: `${outboundBase}/failure`,
      secret: "test-secret",
      eventId: randomUUID(),
      payload: { kind: "test" },
    });
    await attemptOutboundDelivery(delivery.id, `${outboundBase}/failure`, "test-secret", { kind: "test" });
    const first = await db.webhookDelivery.findUniqueOrThrow({ where: { id: delivery.id } });
    expect(first.status).toBe("failed");
    expect(first.nextRetryAt!.getTime()).toBeGreaterThan(Date.now() + 20_000);

    expect((await attemptOutboundDelivery(delivery.id, `${outboundBase}/failure`, "test-secret", { kind: "test" })).delivered).toBe(false);
    expect(outboundRequests - before).toBe(1);
    for (let attempt = 2; attempt <= 5; attempt += 1) {
      await db.webhookDelivery.update({ where: { id: delivery.id }, data: { nextRetryAt: new Date(0) } });
      await attemptOutboundDelivery(delivery.id, `${outboundBase}/failure`, "test-secret", { kind: "test" });
      const current = await db.webhookDelivery.findUniqueOrThrow({ where: { id: delivery.id } });
      expect(current.attempts).toBe(attempt);
      if (attempt === 2) expect(current.nextRetryAt!.getTime()).toBeGreaterThan(first.nextRetryAt!.getTime());
    }
    const suspended = await db.webhookDelivery.findUniqueOrThrow({ where: { id: delivery.id } });
    expect(suspended.status).toBe("suspended");
    expect(outboundRequests - before).toBe(5);
  });
});
