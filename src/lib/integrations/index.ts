import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { BaseConnector, ConnectorError, type CommandResult } from "./sdk";
import { RestConnector } from "./rest-connector";
import { NominatimGisConnector } from "./gis-nominatim";
import { ResendCommsConnector } from "./comms-resend";
import { SyntheticItsmConnector } from "./synthetic-itsm";
import { authorizeToolInvocation } from "./policy";
import { loadCredential } from "./vault";
import { publishEvent } from "./events";

/**
 * TAVYRA Integration Fabric — connector wiring + governed execution.
 *
 * Built-in providers are constructed here. `executeGoverned()` is the only
 * path agents use: policy check → receipt (idempotent) → connector call →
 * status honest update. Consequential actions pause at `submitted` until a
 * recorded human approval arrives.
 */

/** connectorId → factory. Provider SDKs register here, never in agents. */
const FACTORIES: Record<string, () => BaseConnector> = {
  "rest.generic": () => new RestConnector(),
  "gis.nominatim": () => new NominatimGisConnector(),
  "comms.resend": () => new ResendCommsConnector(),
  "itsm.synthetic-municipal": () => new SyntheticItsmConnector(),
};

export function supportedConnectorIds(): string[] {
  return Object.keys(FACTORIES);
}

export function buildConnector(connectorId: string): BaseConnector {
  const factory = FACTORIES[connectorId];
  if (!factory) throw new Error(`Unknown connector: ${connectorId}`);
  return factory();
}

/** Hydrate a connector from its registry row (config + decrypted credential). */
export async function hydrateConnector(rowId: string): Promise<{ connector: BaseConnector; tenantId: string; connectorId: string }> {
  const row = await db.integrationConnector.findUnique({ where: { id: rowId } });
  if (!row) throw new Error("Connector not found");
  if (row.suspended) throw new ConnectorError("forbidden", "Connector is suspended", false);
  const connector = buildConnector(row.connectorId);
  const config = JSON.parse(row.configJson || "{}") as Record<string, unknown>;
  let credential: Record<string, string> = {};
  const hasCredential = await db.connectorCredential.findUnique({ where: { connectorId: rowId } });
  if (hasCredential) {
    const stored = await loadCredential(rowId);
    credential = { auth_type: stored.authType, ...stored.fields };
  }
  connector.configure(config, credential);
  await connector.initialize();
  return { connector, tenantId: row.tenantId, connectorId: row.connectorId };
}

export function tenantForAccount(org: string | null | undefined): string {
  const slug = (org ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return slug ? `org-${slug}` : "tavyra-default";
}

const executeSchema = z.object({
  connectorRowId: z.string().min(1),
  agent: z.string().min(1).max(20),
  tool: z.string().min(1).max(80),
  command: z.string().min(1).max(80),
  payload: z.record(z.string(), z.unknown()),
  actorId: z.string().min(1).max(200),
  idempotencyKey: z.string().min(1).max(120),
});

export type ExecuteInput = z.infer<typeof executeSchema>;

function scopedIdempotencyKey(tenantId: string, key: string): string {
  const digest = createHash("sha256").update(`${tenantId}\0${key}`).digest("hex");
  return `tvy_${digest}`;
}

/**
 * Governed execution for agent tool calls. Returns the receipt; the receipt
 * status tells the truth (submitted → accepted → …), never "done" on send.
 * The connector must belong to the requester's tenant — cross-tenant
 * execution is refused even with a valid row id.
 */
export async function executeGoverned(raw: ExecuteInput, requesterTenantId: string) {
  const input = executeSchema.parse(raw);
  const policy = authorizeToolInvocation(input.agent, input.tool);
  if (!policy.allowed) throw new Error(`Refused: ${policy.reason}`);

  const { connector, tenantId } = await hydrateConnector(input.connectorRowId);
  if (tenantId !== requesterTenantId) throw new Error("Connector belongs to a different tenant — refused");

  const idempotencyKey = scopedIdempotencyKey(tenantId, input.idempotencyKey);
  const existing = await db.commandReceipt.findUnique({ where: { idempotencyKey } });
  if (existing) return existing;
  const legacy = await db.commandReceipt.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (legacy?.tenantId === tenantId) return legacy;

  const receiptId = randomUUID();
  const receipt = await db.commandReceipt.upsert({
    where: { idempotencyKey },
    create: {
      id: receiptId,
      connectorId: input.connectorRowId,
      tenantId,
      command: input.command,
      idempotencyKey,
      status: "submitted",
      detail: policy.requiresApproval
        ? "Consequential action held for recorded human approval"
        : "Accepted for execution",
      actorId: input.actorId,
    },
    update: {},
  });
  if (receipt.tenantId !== tenantId) throw new Error("Idempotency key could not be claimed");
  if (receipt.id !== receiptId) return receipt;

  if (policy.requiresApproval) {
    await publishEvent({
      eventType: "agent.approval_requested",
      source: "tavyra.integrations.policy",
      tenantId,
      subject: `receipt:${receipt.id}`,
      actor: { type: "agent", id: input.agent },
      data: { tool: input.tool, command: input.command },
    });
    return receipt;
  }

  let result: CommandResult;
  try {
    result = await connector.executeCommand({
      command: input.command,
      idempotencyKey,
      tenantId,
      actorId: input.actorId,
      payload: input.payload,
    });
  } catch (error) {
    const kind = error instanceof ConnectorError ? error.kind : "unknown";
    await db.commandReceipt.update({
      where: { id: receipt.id },
      data: { status: "failed", detail: (error instanceof Error ? error.message : "execution failed").slice(0, 500) },
    });
    await publishEvent({
      eventType: "external.command_failed",
      source: "tavyra.integrations.executor",
      tenantId,
      subject: `receipt:${receipt.id}`,
      actor: { type: "agent", id: input.agent },
      data: { kind, command: input.command },
    });
    throw error;
  }

  await db.commandReceipt.update({
    where: { id: receipt.id },
    data: { status: result.status, externalRef: result.externalRef ?? null, detail: result.detail.slice(0, 500) },
  });
  await publishEvent({
    eventType: result.status === "executed" ? "external.command_acknowledged" : "external.command_submitted",
    source: "tavyra.integrations.executor",
    tenantId,
    subject: `receipt:${receipt.id}`,
    actor: { type: "agent", id: input.agent },
    data: { command: input.command, status: result.status },
  });
  return db.commandReceipt.findUniqueOrThrow({ where: { id: receipt.id } });
}

/** Record a human approval and continue a held consequential command. */
export async function approveReceipt(receiptId: string, approverId: string, payload: Record<string, unknown> = {}, requesterTenantId?: string) {
  const receipt = await db.commandReceipt.findUniqueOrThrow({ where: { id: receiptId } });
  if (receipt.status !== "submitted") throw new Error("Only held (submitted) receipts can be approved");
  if (requesterTenantId && receipt.tenantId !== requesterTenantId) throw new Error("Receipt belongs to a different tenant — refused");
  const { connector, tenantId } = await hydrateConnector(receipt.connectorId);
  const approvedAt = new Date();
  const claimed = await db.commandReceipt.updateMany({
    where: {
      id: receiptId,
      status: "submitted",
      approvedAt: null,
      ...(requesterTenantId ? { tenantId: requesterTenantId } : {}),
    },
    data: { status: "executing", approvedBy: approverId, approvedAt },
  });
  if (claimed.count !== 1) throw new Error("Only held (submitted) receipts can be approved");
  let result: CommandResult;
  try {
    result = await connector.executeCommand({
      command: receipt.command,
      idempotencyKey: receipt.idempotencyKey,
      tenantId,
      actorId: receipt.actorId,
      payload,
    });
  } catch (error) {
    await db.commandReceipt.update({
      where: { id: receiptId },
      data: { status: "failed", detail: (error instanceof Error ? error.message : "execution failed").slice(0, 500) },
    });
    throw error;
  }
  return db.commandReceipt.update({
    where: { id: receiptId },
    data: { status: result.status, externalRef: result.externalRef ?? null, detail: result.detail.slice(0, 500) },
  });
}
