import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";

/**
 * TAVYRA Integration Fabric — event envelope, internal catalogue, outbox.
 *
 * The IntegrationEvent table is both the durable log and the outbox:
 * `publish()` is idempotent on event_id, and consumers flip rows to
 * consumed/failed. Secrets and access tokens must never enter `data`.
 */

export const eventEnvelopeSchema = z.object({
  event_id: z.string().min(1).max(120),
  event_type: z.string().min(1).max(160),
  schema_version: z.string().regex(/^\d+\.\d+\.\d+$/),
  occurred_at: z.string().datetime(),
  source: z.string().min(1).max(160),
  tenant_id: z.string().min(1).max(120),
  subject: z.string().min(1).max(240),
  correlation_id: z.string().max(120).optional().default(""),
  causation_id: z.string().max(120).optional().default(""),
  idempotency_key: z.string().min(1).max(120),
  actor: z.object({
    type: z.enum(["user", "agent", "connector", "system"]),
    id: z.string().min(1).max(200),
  }),
  classification: z
    .enum(["public", "organization_private", "restricted", "secret"])
    .default("organization_private"),
  data: z.record(z.string(), z.unknown()).default({}),
});

export type EventEnvelope = z.infer<typeof eventEnvelopeSchema>;

/** Internal event catalogue — families from the fabric specification. */
export const EVENT_CATALOGUE: Record<string, string[]> = {
  reports: [
    "report.received",
    "report.validated",
    "report.normalized",
    "report.submitted",
    "report.rejected",
  ],
  cases: [
    "case.created",
    "case.updated",
    "case.assigned",
    "case.escalated",
    "case.status_changed",
    "case.closed",
  ],
  evidence: [
    "evidence.attached",
    "evidence.assessed",
    "evidence.verified",
    "evidence.rejected",
    "evidence.conflict_detected",
  ],
  agents: [
    "agent.run_created",
    "agent.run_started",
    "agent.tool_invoked",
    "agent.run_completed",
    "agent.run_failed",
    "agent.approval_requested",
  ],
  actions: [
    "action.proposed",
    "action.approved",
    "action.rejected",
    "action.execution_started",
    "action.execution_completed",
    "action.execution_failed",
  ],
  integrations: [
    "integration.connected",
    "integration.disconnected",
    "integration.health_changed",
    "external.event_received",
    "external.command_submitted",
    "external.command_acknowledged",
    "external.command_failed",
    "external.record_reconciled",
  ],
  resolution: [
    "resolution.submitted",
    "resolution.verified",
    "case.reopened",
  ],
  blockchain: [
    "proof.batch_created",
    "proof.batch_queued",
    "proof.anchor_submitted",
    "proof.anchor_confirmed",
    "proof.anchor_finalized",
    "proof.anchor_failed",
  ],
};

export const KNOWN_EVENT_TYPES = new Set(
  Object.values(EVENT_CATALOGUE).flat(),
);

const SECRET_KEYS = ["token", "secret", "password", "apiKey", "api_key", "credential", "authorization"];

function assertNoSecrets(value: unknown, path = "data"): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertNoSecrets(item, `${path}[${index}]`));
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (SECRET_KEYS.some((s) => key.toLowerCase().includes(s.toLowerCase()))) {
      throw new Error(`Event ${path}.${key} looks like a credential — refused`);
    }
    assertNoSecrets(item, `${path}.${key}`);
  }
}

export interface PublishInput {
  eventType: string;
  source: string;
  tenantId?: string;
  subject: string;
  correlationId?: string;
  causationId?: string;
  actor: { type: "user" | "agent" | "connector" | "system"; id: string };
  classification?: EventEnvelope["classification"];
  data?: Record<string, unknown>;
  eventId?: string;
}

/** Idempotent publish: same event_id returns the existing row untouched. */
export async function publishEvent(input: PublishInput) {
  if (!KNOWN_EVENT_TYPES.has(input.eventType)) {
    throw new Error(`Unknown event type: ${input.eventType}`);
  }
  const data = input.data ?? {};
  assertNoSecrets(data);
  const eventId = input.eventId ?? `evt_${randomUUID()}`;
  const tenantId = input.tenantId ?? "tavyra-default";
  const existing = await db.integrationEvent.findUnique({
    where: { eventId },
  });
  if (existing) {
    if (existing.tenantId !== tenantId) throw new Error("Event id is already in use by another tenant");
    return existing;
  }
  const published = await db.integrationEvent.upsert({
    where: { eventId },
    create: {
      eventId,
      eventType: input.eventType,
      schemaVersion: "1.0.0",
      source: input.source,
      tenantId,
      subject: input.subject,
      correlationId: input.correlationId ?? "",
      causationId: input.causationId ?? "",
      actorType: input.actor.type,
      actorId: input.actor.id,
      classification: input.classification ?? "organization_private",
      dataJson: JSON.stringify(data),
      status: "published",
    },
    update: {},
  });
  if (published.tenantId !== tenantId) throw new Error("Event id is already in use by another tenant");
  return published;
}

/**
 * Minimal AsyncAPI description of the catalogue, generated from the same
 * source of truth — documentation cannot drift from the code.
 */
export function asyncApiDocument(info: { title: string; version: string }) {
  const channels: Record<string, unknown> = {};
  for (const [family, types] of Object.entries(EVENT_CATALOGUE)) {
    for (const type of types) {
      channels[`tavyra/${family}/${type}`] = {
        publish: {
          message: {
            name: type,
            payload: {
              type: "object",
              required: ["event_id", "event_type", "occurred_at", "tenant_id", "subject", "actor"],
              properties: {
                event_id: { type: "string" },
                event_type: { const: type },
                schema_version: { type: "string", pattern: "^\\d+\\.\\d+\\.\\d+$" },
                occurred_at: { type: "string", format: "date-time" },
                source: { type: "string" },
                tenant_id: { type: "string" },
                subject: { type: "string" },
                actor: { type: "object" },
                data: { type: "object" },
              },
            },
          },
        },
      };
    }
  }
  return {
    asyncapi: "2.6.0",
    info: { title: info.title, version: info.version },
    channels,
  };
}
