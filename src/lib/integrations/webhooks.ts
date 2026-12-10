import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { publishEvent } from "./events";
import { safeFetch, readCappedText } from "./http-client";
import { ConnectorError } from "./sdk";

/**
 * TAVYRA Integration Fabric — webhook gateway.
 *
 * Inbound: HMAC signature + timestamp window + replay dedupe on event_id,
 * tenant resolved from the registered endpoint (never from the payload).
 * Outbound: signed delivery attempts with retry/backoff and endpoint
 * suspension after repeated failures.
 */

const TIMESTAMP_TOLERANCE_SECONDS = 300;
const SUSPEND_AFTER_FAILURES = 5;

export function newWebhookSecret(): string {
  return randomBytes(32).toString("hex");
}

export function hashSecret(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

const inboundSchema = z.object({
  event_id: z.string().min(1).max(120),
  event_type: z.string().min(1).max(160),
  subject: z.string().min(1).max(240).default("external:unknown"),
  data: z.record(z.string(), z.unknown()).default({}),
});

export interface InboundResult {
  status: "verified" | "duplicate" | "rejected";
  reason: string;
}

/**
 * Verify + persist an inbound webhook. The caller supplies the raw body,
 * the `x-tavyra-signature` header (`sha256=<hex>`), and the
 * `x-tavyra-timestamp` header (unix seconds).
 */
export async function handleInboundWebhook(
  endpointId: string,
  rawBody: string,
  signature: string | null,
  timestampHeader: string | null,
  providedSecret: string,
): Promise<InboundResult> {
  const endpoint = await db.webhookEndpoint.findUnique({ where: { id: endpointId } });
  if (!endpoint || !endpoint.active) {
    return { status: "rejected", reason: "Unknown or suspended endpoint" };
  }
  if (!safeEqualHex(hashSecret(providedSecret), endpoint.secretHash)) {
    await db.webhookDelivery.create({
      data: { direction: "inbound", target: endpointId, tenantId: endpoint.tenantId, status: "rejected", error: "signature mismatch" },
    });
    return { status: "rejected", reason: "Signature mismatch" };
  }
  const timestamp = Number(timestampHeader ?? "0");
  if (!Number.isFinite(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > TIMESTAMP_TOLERANCE_SECONDS) {
    await db.webhookDelivery.create({
      data: { direction: "inbound", target: endpointId, tenantId: endpoint.tenantId, status: "rejected", error: "timestamp outside tolerance" },
    });
    return { status: "rejected", reason: "Timestamp outside tolerance (replay protection)" };
  }
  const expected = `sha256=${createHmac("sha256", providedSecret).update(rawBody).digest("hex")}`;
  if (!signature || !safeEqualHex(signature, expected)) {
    await db.webhookDelivery.create({
      data: { direction: "inbound", target: endpointId, tenantId: endpoint.tenantId, status: "rejected", error: "signature mismatch" },
    });
    return { status: "rejected", reason: "Signature mismatch" };
  }
  let payload: z.infer<typeof inboundSchema>;
  try {
    payload = inboundSchema.parse(JSON.parse(rawBody));
  } catch {
    await db.webhookDelivery.create({
      data: { direction: "inbound", target: endpointId, tenantId: endpoint.tenantId, status: "rejected", error: "invalid payload schema" },
    });
    return { status: "rejected", reason: "Invalid payload schema" };
  }
  const deliveryId = `wh_${createHash("sha256").update(`${endpoint.tenantId}\0${payload.event_id}`).digest("hex")}`;
  let delivery = await db.webhookDelivery.findUnique({ where: { id: deliveryId } });
  if (delivery?.status === "verified") {
    return { status: "duplicate", reason: "event_id already processed" };
  }
  if (!delivery) {
    delivery = await db.webhookDelivery.upsert({
      where: { id: deliveryId },
      create: { id: deliveryId, direction: "inbound", target: endpointId, tenantId: endpoint.tenantId, eventId: payload.event_id, status: "received" },
      update: {},
    });
    if (delivery.status === "verified") return { status: "duplicate", reason: "event_id already processed" };
  }
  // Tenant comes from the endpoint registration — never from the payload.
  await publishEvent({
    eventType: "external.event_received",
    source: `tavyra.webhooks.${endpoint.provider}`,
    tenantId: endpoint.tenantId,
    subject: payload.subject,
    actor: { type: "connector", id: endpoint.provider },
    data: { endpointId, eventType: payload.event_type, payload: payload.data },
    eventId: `evt_webhook_${createHash("sha256").update(`${endpoint.tenantId}\0${payload.event_id}`).digest("hex")}`,
  });
  await db.webhookDelivery.update({ where: { id: delivery.id }, data: { status: "verified" } });
  return { status: "verified", reason: "Accepted and published as external.event_received" };
}

export interface OutboundInput {
  tenantId: string;
  url: string;
  secret: string;
  eventId: string;
  payload: Record<string, unknown>;
}

function outboundUrl(raw: string): URL {
  const url = new URL(raw);
  if (url.username || url.password) throw new ConnectorError("forbidden", "Webhook URL must not embed credentials", false);
  const host = url.hostname.toLowerCase();
  const loopback = host === "localhost" || host === "127.0.0.1" || host === "[::1]";
  if (url.protocol !== "https:" && !(url.protocol === "http:" && loopback && process.env.TAVYRA_TEST_LOOPBACK === "1")) {
    throw new ConnectorError("forbidden", "Outbound webhooks require HTTPS", false);
  }
  return url;
}

/** Queue one signed outbound delivery attempt. */
export async function queueOutboundDelivery(input: OutboundInput) {
  if (!input.eventId.trim() || input.eventId.length > 120 || /[\r\n]/.test(input.eventId)) {
    throw new ConnectorError("malformed", "Webhook event id is invalid", false);
  }
  const url = outboundUrl(input.url);
  const deliveryId = `wh_out_${createHash("sha256").update(`${input.tenantId}\0${input.eventId}\0${url.origin}${url.pathname}${url.search}`).digest("hex")}`;
  return db.webhookDelivery.upsert({
    where: { id: deliveryId },
    create: {
      id: deliveryId,
      direction: "outbound",
      target: url.origin.toLowerCase(),
      tenantId: input.tenantId,
      eventId: input.eventId,
      status: "received",
    },
    update: {},
  });
}

/** Attempt a single outbound delivery (idempotent per delivery row). */
export async function attemptOutboundDelivery(
  deliveryId: string,
  url: string,
  secret: string,
  payload: Record<string, unknown>,
): Promise<{ delivered: boolean; statusCode?: number; error?: string }> {
  const delivery = await db.webhookDelivery.findUnique({ where: { id: deliveryId } });
  if (!delivery || delivery.direction !== "outbound") return { delivered: false, error: "Outbound delivery not found" };
  if (!delivery.eventId) return { delivered: false, error: "Outbound delivery has no idempotency key" };
  let targetUrl: URL;
  try {
    targetUrl = outboundUrl(url);
  } catch (error) {
    return { delivered: false, error: error instanceof Error ? error.message : "Invalid webhook URL" };
  }
  if (delivery.target !== targetUrl.origin.toLowerCase() && delivery.target !== targetUrl.hostname.toLowerCase()) {
    return { delivered: false, error: "Webhook URL does not match the queued delivery target" };
  }
  const now = new Date();
  const claim = await db.webhookDelivery.updateMany({
    where: {
      id: deliveryId,
      direction: "outbound",
      attempts: { lt: SUSPEND_AFTER_FAILURES },
      OR: [
        { status: "received" },
        { status: "failed", OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: now } }] },
        { status: "sending", nextRetryAt: { lte: now } },
      ],
    },
    data: { status: "sending", attempts: { increment: 1 }, error: null, nextRetryAt: new Date(now.getTime() + 30_000) },
  });
  if (claim.count !== 1) return { delivered: false, error: "Delivery is already in progress, not due, or no longer retryable" };
  const claimed = await db.webhookDelivery.findUniqueOrThrow({ where: { id: deliveryId } });

  try {
    const body = JSON.stringify(payload);
    const signature = `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
    const response = await safeFetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-tavyra-signature": signature,
        "x-tavyra-timestamp": String(Math.floor(Date.now() / 1000)),
        "idempotency-key": delivery.eventId,
      },
      body,
      timeoutMs: 10_000,
      allowedContentTypes: ["application/json"],
    });
    await readCappedText(response, 256_000);
    const completed = await db.webhookDelivery.updateMany({
      where: { id: deliveryId, direction: "outbound", status: "sending", attempts: claimed.attempts },
      data: { status: "delivered", statusCode: response.status, error: null, nextRetryAt: null },
    });
    if (completed.count !== 1) return { delivered: false, error: "Delivery claim expired before completion" };
    return { delivered: true, statusCode: response.status };
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 300) : "delivery failed";
    const suspended = claimed.attempts >= SUSPEND_AFTER_FAILURES;
    const retryDelay = Math.min(3_600_000, 30_000 * 2 ** Math.min(10, claimed.attempts - 1));
    await db.webhookDelivery.updateMany({
      where: { id: deliveryId, direction: "outbound", status: "sending", attempts: claimed.attempts },
      data: {
        status: suspended ? "suspended" : "failed",
        error: message,
        nextRetryAt: suspended ? null : new Date(Date.now() + retryDelay),
      },
    });
    return { delivered: false, error: message };
  }
}
