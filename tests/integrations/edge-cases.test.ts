import "../integrations/setup";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { db } from "@/lib/db";
import { createSessionToken } from "@/lib/server-auth";
import { POST as casesPOST, GET as casesGET } from "@/app/api/cases/route";
import { POST as walletsPOST } from "@/app/api/chain/wallets/route";
import { POST as proofsPOST } from "@/app/api/chain/proofs/route";
import { POST as executePOST } from "@/app/api/integrations/execute/route";
import { executeGoverned, approveReceipt, tenantForAccount } from "@/lib/integrations";
import { listConnectors, registerConnector, setConnectorSuspended } from "@/lib/integrations/registry";
import { handleInboundWebhook, newWebhookSecret, hashSecret } from "@/lib/integrations/webhooks";
import { toCanonical } from "@/lib/integrations/canonical";
import { issueChallenge } from "@/lib/chain/wallets";

/**
 * Edge-case catalogue automation. Scenario IDs match docs/EDGE_CASES.md.
 * Route-level tests craft real signed session cookies — no mocks.
 */

function authed(path: string, token: string, init?: RequestInit, headers?: Record<string, string>): Request {
  return new Request(`http://localhost${path}`, {
    ...init,
    headers: { cookie: `tvy_session=${token}`, origin: "http://localhost", "content-type": "application/json", ...(init?.headers as Record<string, string> | undefined), ...(headers ?? {}) },
  });
}

async function seedMember(email: string, verified = true) {
  return db.member.upsert({
    where: { email },
    create: { id: `mbr-${randomBytes(4).toString("hex")}`, name: "Edge Tester", email, emailVerifiedAt: verified ? new Date() : null },
    update: { emailVerifiedAt: verified ? new Date() : null },
  });
}

function memberToken(memberId: string): string {
  return createSessionToken(memberId, "member", 3600);
}

function validCase(overrides: Record<string, unknown> = {}) {
  return {
    title: "Flooded access road after overnight storm",
    category: "Flooding",
    location: "Test district",
    channel: "Resident app",
    description: "Water covers the access road near the market.",
    privacyProtected: true,
    ...overrides,
  };
}

let server: Server;
let base = "";

beforeAll(async () => {
  server = createServer((req, res) => {
    res.writeHead(401, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "bad key" }));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  server.unref();
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.closeAllConnections();
  server.unref();
  server.close();
});

describe("intake validation (INT)", () => {
  it("INT-17 returns Retry-After when the intake burst limit is exhausted", async () => {
    const member = await seedMember(`int17-${randomBytes(6).toString("hex")}@test.example`);
    const token = memberToken(member.id);
    const submit = (attempt: number) => casesPOST(authed("/api/cases", token, {
      method: "POST",
      headers: { "idempotency-key": `int17-${attempt}-${randomBytes(4).toString("hex")}` },
      body: "{",
    }));

    for (let attempt = 0; attempt < 20; attempt += 1) {
      expect((await submit(attempt)).status).toBe(400);
    }
    const limited = await submit(20);
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("600");
  });

  it("INT-06 returns the same case for concurrent retries with one idempotency key", async () => {
    const member = await seedMember(`int06-${randomBytes(6).toString("hex")}@test.example`);
    const token = memberToken(member.id);
    const idempotencyKey = `int06-${randomBytes(16).toString("hex")}`;
    const submit = () => casesPOST(authed("/api/cases", token, {
      method: "POST",
      headers: { "idempotency-key": idempotencyKey },
      body: JSON.stringify(validCase({ title: "Concurrent intake retry case" })),
    }));

    const [first, second] = await Promise.all([submit(), submit()]);
    expect([200, 201]).toContain(first.status);
    expect([200, 201]).toContain(second.status);
    const firstBody = await first.json();
    const secondBody = await second.json();
    expect(secondBody.case.id).toBe(firstBody.case.id);
    expect(await db.case.count({ where: { ownerId: member.id, submissionKey: idempotencyKey } })).toBe(1);
  });

  it("INT-01 rejects empty titles", async () => {
    const member = await seedMember("int01@test.example");
    const response = await casesPOST(authed("/api/cases", memberToken(member.id), { method: "POST", headers: { "idempotency-key": `int01-${Date.now()}` } as Record<string, string>, body: JSON.stringify(validCase({ title: "" })) }));
    expect(response.status).toBe(422); // int01
  });

  it("INT-02 rejects oversized descriptions", async () => {
    const member = await seedMember("int02@test.example");
    const response = await casesPOST(authed("/api/cases", memberToken(member.id), { method: "POST", headers: { "idempotency-key": `int02-${Date.now()}` } as Record<string, string>, body: JSON.stringify(validCase({ description: "x".repeat(4001) })) }));
    expect(response.status).toBe(422); // int02
  });

  it("INT-03 rejects overlong titles", async () => {
    const member = await seedMember("int03@test.example");
    const response = await casesPOST(authed("/api/cases", memberToken(member.id), { method: "POST", headers: { "idempotency-key": `int03-${Date.now()}` } as Record<string, string>, body: JSON.stringify(validCase({ title: "x".repeat(121) })) }));
    expect(response.status).toBe(422); // int03
  });

  it("INT-04 rejects single-character categories", async () => {
    const member = await seedMember("int04@test.example");
    const response = await casesPOST(authed("/api/cases", memberToken(member.id), { method: "POST", headers: { "idempotency-key": `int04-${Date.now()}` } as Record<string, string>, body: JSON.stringify(validCase({ category: "x" })) }));
    expect(response.status).toBe(422); // int04
  });

  it("INT-05 rejects missing channels", async () => {
    const member = await seedMember("int05@test.example");
    const response = await casesPOST(authed("/api/cases", memberToken(member.id), { method: "POST", headers: { "idempotency-key": `int05-${Date.now()}` } as Record<string, string>, body: JSON.stringify(validCase({ channel: "" })) }));
    expect(response.status).toBe(422); // int05
  });

  it("INT-07 rejects non-JSON content types", async () => {
    const member = await seedMember("int07@test.example");
    const request = new Request("http://localhost/api/cases", {
      method: "POST",
      headers: { cookie: `tvy_session=${memberToken(member.id)}`, origin: "http://localhost", "content-type": "text/plain", "idempotency-key": `int07-${Date.now()}` },
      body: "plain text",
    });
    expect((await casesPOST(request)).status).toBe(415);
  });

  it("INT-11 stores SQL metacharacters literally", async () => {
    const member = await seedMember("int11@test.example");
    const title = "Flooded road' OR '1'='1";
    const response = await casesPOST(authed("/api/cases", memberToken(member.id), { method: "POST", headers: { "idempotency-key": `int11-${Date.now()}` } as Record<string, string>, body: JSON.stringify(validCase({ title })) }));
    expect(response.status).toBe(201); // int11
    const stored = await db.case.findFirstOrThrow({ where: { ownerId: member.id }, orderBy: { createdAt: "desc" } });
    expect(stored.title).toBe(title);
  });

  it("INT-13 accepts unicode titles", async () => {
    const member = await seedMember("int13@test.example");
    const response = await casesPOST(authed("/api/cases", memberToken(member.id), { method: "POST", headers: { "idempotency-key": `int13-${Date.now()}` } as Record<string, string>, body: JSON.stringify(validCase({ title: "Barabara imefurika 🌊 Kampala" })) }));
    expect(response.status).toBe(201); // int13
  });

  it("INT-14 rejects oversized locations", async () => {
    const member = await seedMember("int14@test.example");
    const response = await casesPOST(authed("/api/cases", memberToken(member.id), { method: "POST", headers: { "idempotency-key": `int14-${Date.now()}` } as Record<string, string>, body: JSON.stringify(validCase({ location: "x".repeat(161) })) }));
    expect(response.status).toBe(422); // int14
  });

  it("INT-19 accepts mixed-language text verbatim", async () => {
    const member = await seedMember("int19@test.example");
    const response = await casesPOST(authed("/api/cases", memberToken(member.id), { method: "POST", headers: { "idempotency-key": `int19-${Date.now()}` } as Record<string, string>, body: JSON.stringify(validCase({ description: "Maji imejaa hapa Flooded road kabisa" })) }));
    expect(response.status).toBe(201); // int19
  });

  it("LOC-01 accepts missing locations", async () => {
    const member = await seedMember("loc01@test.example");
    const response = await casesPOST(authed("/api/cases", memberToken(member.id), { method: "POST", headers: { "idempotency-key": `loc01-${Date.now()}` } as Record<string, string>, body: JSON.stringify({ ...validCase(), location: undefined }) }));
    expect(response.status).toBe(201); // loc01
  });
});

describe("privacy and tenancy (PRI)", () => {
  it("PRI-02 hides other members' cases", async () => {
    const owner = await seedMember("pri02a@test.example");
    const stranger = await seedMember("pri02b@test.example");
    await db.case.create({
      data: { ref: `TAV-PRI02-${Date.now()}`, ownerId: owner.id, title: "Private case", category: "Flooding", location: "", channel: "app" },
    });
    const response = await casesGET(authed("/api/cases", memberToken(stranger.id)));
    expect(response.status).toBe(200);
    const body = (await response.json()) as { cases: Array<{ ownerId: string }> };
    expect(body.cases.every((c) => c.ownerId === stranger.id)).toBe(true);
  });

  it("PRI-03 scopes connectors by tenant", async () => {
    await registerConnector({ connectorId: "edge.scoped", name: "Scoped", vendor: "t", category: "custom", tenantId: "tenant-edge-a" }, "tester");
    const visible = await listConnectors("tenant-edge-b");
    expect(visible.some((c) => c.connectorId === "edge.scoped")).toBe(false);
    const own = await listConnectors("tenant-edge-a");
    expect(own.some((c) => c.connectorId === "edge.scoped")).toBe(true);
  });

  it("WAL-07 rejects wallet linking without a member account", async () => {
    const demoToken = createSessionToken("acc-david", "operator", 3600);
    const response = await walletsPOST(authed("/api/chain/wallets", demoToken, { method: "POST", body: JSON.stringify({ action: "challenge", network: "ethereum", address: "0x0000000000000000000000000000000000000001" }) }));
    expect(response.status).toBe(403);
  });
});

describe("agent and action governance (AGT/ACT)", () => {
  async function heldReceipt() {
    const row = await db.integrationConnector.upsert({
      where: { tenantId_connectorId: { tenantId: "t-edge-gov", connectorId: "itsm.synthetic-municipal" } },
      create: { connectorId: "itsm.synthetic-municipal", tenantId: "t-edge-gov", name: "S", vendor: "t", category: "case-management", synthetic: true },
      update: {},
    });
    const { resetSyntheticStore } = await import("@/lib/integrations/synthetic-itsm");
    resetSyntheticStore("t-edge-gov");
    const created = await executeGoverned({
      connectorRowId: row.id, agent: "ATLAS", tool: "itsm.create", command: "itsm.create",
      payload: { title: "Gov" }, actorId: "op-1", idempotencyKey: `edge-gov-${Date.now()}`,
    }, "t-edge-gov");
    const held = await executeGoverned({
      connectorRowId: row.id, agent: "ATLAS", tool: "itsm.assign", command: "itsm.assign",
      payload: {}, actorId: "op-1", idempotencyKey: `edge-hold-${Date.now()}`,
    }, "t-edge-gov");
    return { row, heldId: held.id, orderId: created.externalRef as string };
  }

  it("AGT-12 rejects approval without ops.approve", async () => {
    const { heldId } = await heldReceipt();
    const member = await seedMember("agt12@test.example");
    const response = await executePOST(authed("/api/integrations/execute?action=approve", memberToken(member.id), {
      method: "POST", body: JSON.stringify({ receiptId: heldId, payload: {} }),
    }));
    // Members lack integrations.manage entirely → 403 at the gate.
    expect([403, 404]).toContain(response.status);
  });

  it("AGT-13 rejects double approval", async () => {
    const { heldId, orderId } = await heldReceipt();
    const first = await approveReceipt(heldId, "cmd-1", { id: orderId, assignee: "Crew" }, "t-edge-gov");
    expect(first.status).not.toBe("submitted");
    await expect(approveReceipt(heldId, "cmd-1", { id: orderId, assignee: "Crew" }, "t-edge-gov")).rejects.toThrow(/Only held/);
  });

  it("ACT-04 blocks execution after connector suspension", async () => {
    const row = await db.integrationConnector.upsert({
      where: { tenantId_connectorId: { tenantId: "t-edge-sus", connectorId: "itsm.synthetic-municipal" } },
      create: { connectorId: "itsm.synthetic-municipal", tenantId: "t-edge-sus", name: "S", vendor: "t", category: "case-management", synthetic: true },
      update: {},
    });
    await setConnectorSuspended(row.id, "t-edge-sus", true, "tester");
    await expect(executeGoverned({
      connectorRowId: row.id, agent: "ATLAS", tool: "itsm.create", command: "itsm.create",
      payload: { title: "X" }, actorId: "op-1", idempotencyKey: `edge-sus-${Date.now()}`,
    }, "t-edge-sus")).rejects.toThrow(/suspended/i);
  });

  it("ACT-10 rejects approval with an unusable payload", async () => {
    const { heldId } = await heldReceipt();
    await expect(approveReceipt(heldId, "cmd-1", {}, "t-edge-gov")).rejects.toThrow();
  });

  it("ACT-12 rejects unknown commands", async () => {
    const row = await db.integrationConnector.findFirstOrThrow({ where: { tenantId: "t-edge-gov" } });
    await expect(executeGoverned({
      connectorRowId: row.id, agent: "ATLAS", tool: "itsm.create", command: "itsm.nope",
      payload: {}, actorId: "op-1", idempotencyKey: `edge-unk-${Date.now()}`,
    }, "t-edge-gov")).rejects.toThrow(/Unsupported synthetic command/);
  });

  it("ACT-13 rejects unknown connector ids", async () => {
    await expect(executeGoverned({
      connectorRowId: "no-such-connector", agent: "ORIN", tool: "gis.geocode", command: "x",
      payload: {}, actorId: "op-1", idempotencyKey: `edge-unkc-${Date.now()}`,
    }, "t-edge-gov")).rejects.toThrow(/not found/i);
  });

  it("ACT-04 denies role changes at the permission gate", async () => {
    const { can } = await import("@/lib/account-catalog");
    expect(can("member", "ops.approve")).toBe(false);
    expect(can("operator", "ops.approve")).toBe(true);
  });
});

describe("fabric edge behavior (FAB)", () => {
  it("rejects governed execution when the client omits its idempotency key", async () => {
    const tenantId = tenantForAccount("City Works Cell (demo)");
    const connector = await registerConnector({
      connectorId: "itsm.synthetic-municipal", name: "Missing key fixture", vendor: "test",
      category: "case-management", synthetic: true, tenantId,
    }, "tester");
    const before = await db.commandReceipt.count({ where: { tenantId } });
    const token = createSessionToken("acc-david", "operator", 3600);
    const response = await executePOST(authed("/api/integrations/execute?action=execute", token, {
      method: "POST",
      body: JSON.stringify({
        connectorRowId: connector.id, agent: "ATLAS", tool: "itsm.create", command: "itsm.create",
        payload: { title: "No idempotency key" },
      }),
    }));

    expect(response.status).toBe(400);
    expect(await db.commandReceipt.count({ where: { tenantId } })).toBe(before);
  });

  it("FAB-02 refuses live tests without credentials", async () => {
    const row = await registerConnector({
      connectorId: "rest.generic", name: "Edge401", vendor: "t", category: "custom",
      config: { baseUrl: base, healthPath: "/auth", allowLoopbackForTests: true },
      tenantId: "t-edge-401",
    }, "tester");
    const { hydrateConnector } = await import("@/lib/integrations");
    const { connector } = await hydrateConnector(row.id);
    const health = await connector.healthCheck();
    expect(health.ok).toBe(false);
  });

  it("FAB-05 suspended connectors refuse execution", async () => {
    const row = await db.integrationConnector.upsert({
      where: { tenantId_connectorId: { tenantId: "t-edge-s5", connectorId: "itsm.synthetic-municipal" } },
      create: { connectorId: "itsm.synthetic-municipal", tenantId: "t-edge-s5", name: "S", vendor: "t", category: "case-management", synthetic: true },
      update: {},
    });
    await setConnectorSuspended(row.id, "t-edge-s5", true, "tester");
    const { hydrateConnector } = await import("@/lib/integrations");
    await expect(hydrateConnector(row.id)).rejects.toThrow(/suspended/i);
  });

  it("FAB-14 rejects webhooks on suspended endpoints", async () => {
    const { newWebhookSecret, hashSecret } = await import("@/lib/integrations/webhooks");
    const secret = newWebhookSecret();
    const endpoint = await db.webhookEndpoint.create({ data: { provider: "edge-sus", tenantId: "t-edge", secretHash: hashSecret(secret), active: false } });
    const { handleInboundWebhook } = await import("@/lib/integrations/webhooks");
    const result = await handleInboundWebhook(endpoint.id, "{}", null, null, secret);
    expect(result.status).toBe("rejected");
  });

  it("FAB-15 reports invalid mappings without saving", async () => {
    const { POST: mappingsPOST } = await import("@/app/api/integrations/mappings/route");
    const demoToken = createSessionToken("acc-david", "operator", 3600);
    const response = await mappingsPOST(authed("/api/integrations/mappings?action=test", demoToken, {
      method: "POST",
      body: JSON.stringify({ kind: "WorkOrder", record: { kind: "WorkOrder", externalStatus: 42 } }),
    }));
    expect(response.status).toBe(200);
    const body = (await response.json()) as { valid: boolean };
    expect(body.valid).toBe(false);
    expect(() => toCanonical("Nope", {})).toThrow(/Unknown canonical kind/);
  });

  it("LOC-09 rejects empty geocode queries before any network call", async () => {
    const { NominatimGisConnector } = await import("@/lib/integrations/gis-nominatim");
    const connector = new NominatimGisConnector();
    connector.configure({}, {});
    await expect(connector.fetchResource("geocode", { q: "" })).rejects.toThrow();
  });

  it("LOC-10 preserves jurisdiction hints through canonical mapping", async () => {
    expect(
      toCanonical("Geocode", {
        kind: "Geocode",
        query: "Kampala",
        latitude: 0.3,
        longitude: 32.5,
        provenance: {
          provider: "test", systemId: "t", resourceType: "Geocode",
          importedAt: new Date().toISOString(), tenantId: "t-edge",
        },
      }),
    ).toMatchObject({ kind: "Geocode", query: "Kampala" });
  });

  it("WAL-04 rejects malformed wallet addresses", async () => {
    await expect(issueChallenge("mbr-edge", "ethereum", "not-an-address")).rejects.toThrow();
    await expect(issueChallenge("mbr-edge", "solana", "x")).rejects.toThrow();
  });

  it("CHN-06 rejects non-hex verification payloads", async () => {
    const token = createSessionToken("acc-david", "operator", 3600);
    const response = await proofsPOST(authed("/api/chain/proofs?action=verify", token, {
      method: "POST", body: JSON.stringify({ leaf: "zz", root: "zz", proof: [] }),
    }));
    expect(response.status).toBe(400);
  });

  it("tenant slugs stay stable", () => {
    expect(tenantForAccount("City Works Cell")).toBe(tenantForAccount("City Works Cell"));
    expect(tenantForAccount(undefined)).toBe("tavyra-default");
  });

  it("uses the proxy-supplied remote IP instead of a client-controlled leftmost forwarding value", async () => {
    const { requestIp } = await import("@/lib/server-auth");
    const request = new Request("http://localhost/api/test", {
      headers: { "x-real-ip": "198.51.100.17", "x-forwarded-for": "203.0.113.99, 192.0.2.10" },
    });
    expect(requestIp(request)).toBe("198.51.100.17");
    expect(requestIp(new Request("http://localhost/api/test", {
      headers: { "x-forwarded-for": "203.0.113.99" },
    }))).toBe("local");
  });
});
