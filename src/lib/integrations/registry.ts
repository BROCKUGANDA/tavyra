import { z } from "zod";
import { db } from "@/lib/db";
import type { BaseConnector, ConnectorManifest } from "./sdk";
import { publishEvent } from "./events";

/**
 * TAVYRA Integration Fabric — central connector registry.
 *
 * Status transitions are guarded: a connector is never CONNECTED until a
 * live testConnection() succeeds, and repeated failures degrade it
 * automatically. Synthetic demo providers carry their label everywhere so
 * they can never be mistaken for real organizational connections.
 */

export const CONNECTOR_STATUSES = [
  "DRAFT",
  "CONFIGURING",
  "AUTHENTICATION_REQUIRED",
  "TESTING",
  "CONNECTED",
  "DEGRADED",
  "AUTH_EXPIRED",
  "SUSPENDED",
  "DISCONNECTED",
  "FAILED",
] as const;

export type ConnectorStatus = (typeof CONNECTOR_STATUSES)[number];

const registerSchema = z.object({
  connectorId: z.string().min(1).max(120),
  name: z.string().min(1).max(120),
  vendor: z.string().min(1).max(120),
  version: z.string().regex(/^\d+\.\d+\.\d+$/).default("1.0.0"),
  category: z.string().min(1).max(60),
  synthetic: z.boolean().default(false),
  tenantId: z.string().min(1).max(120).default("tavyra-default"),
  config: z.record(z.string(), z.unknown()).default({}),
  capabilities: z.array(z.string().min(1)).default([]),
  scopes: z.array(z.string().min(1)).default([]),
});

export type RegisterInput = z.input<typeof registerSchema>;

/** Serializable connector view — config only, credentials never included. */
export function serializeConnector(row: {
  id: string; connectorId: string; name: string; vendor: string; version: string;
  category: string; synthetic: boolean; status: string; tenantId: string;
  configJson: string; capabilitiesJson: string; scopesJson: string;
  lastHealth: string | null; lastHealthAt: Date | null; consecutiveFailures: number;
  suspended: boolean; createdAt: Date; updatedAt: Date;
  credential?: { authType: string; expiresAt: Date | null } | null;
}) {
  return {
    id: row.id,
    connectorId: row.connectorId,
    name: `${row.synthetic ? "[SYNTHETIC DEMO] " : ""}${row.name}`,
    vendor: row.vendor,
    version: row.version,
    category: row.category,
    synthetic: row.synthetic,
    status: row.status,
    tenantId: row.tenantId,
    config: JSON.parse(row.configJson || "{}"),
    capabilities: JSON.parse(row.capabilitiesJson || "[]"),
    scopes: JSON.parse(row.scopesJson || "[]"),
    credentialPresent: Boolean(row.credential),
    credentialAuthType: row.credential?.authType ?? null,
    credentialExpiresAt: row.credential?.expiresAt?.toISOString() ?? null,
    lastHealth: row.lastHealth,
    lastHealthAt: row.lastHealthAt?.toISOString() ?? null,
    consecutiveFailures: row.consecutiveFailures,
    suspended: row.suspended,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function registerConnector(input: RegisterInput, actorId: string) {
  const parsed = registerSchema.parse(input);
  const row = await db.integrationConnector.upsert({
    where: { tenantId_connectorId: { tenantId: parsed.tenantId, connectorId: parsed.connectorId } },
    create: {
      connectorId: parsed.connectorId,
      name: parsed.name,
      vendor: parsed.vendor,
      version: parsed.version,
      category: parsed.category,
      synthetic: parsed.synthetic,
      status: "CONFIGURING",
      tenantId: parsed.tenantId,
      configJson: JSON.stringify(parsed.config),
      capabilitiesJson: JSON.stringify(parsed.capabilities),
      scopesJson: JSON.stringify(parsed.scopes),
    },
    update: {
      name: parsed.name,
      vendor: parsed.vendor,
      version: parsed.version,
      category: parsed.category,
      synthetic: parsed.synthetic,
      configJson: JSON.stringify(parsed.config),
      capabilitiesJson: JSON.stringify(parsed.capabilities),
      scopesJson: JSON.stringify(parsed.scopes),
    },
    include: { credential: { select: { authType: true, expiresAt: true } } },
  });
  await db.integrationAudit.create({
    data: { tenantId: parsed.tenantId, actor: actorId, action: "connector.registered", target: row.id, detail: parsed.connectorId },
  });
  return serializeConnector(row);
}

export function listConnectors(tenantId: string) {
  return db.integrationConnector
    .findMany({
      where: { tenantId },
      orderBy: { updatedAt: "desc" },
      include: { credential: { select: { authType: true, expiresAt: true } } },
    })
    .then((rows) => rows.map(serializeConnector));
}

/**
 * Run a live connectivity test and promote/demote status on the result.
 * CONNECTED is only ever set here — never by configuration alone.
 */
export async function testConnector(
  rowId: string,
  tenantId: string,
  connector: BaseConnector,
  actorId: string,
) {
  const row = await db.integrationConnector.findUnique({ where: { id: rowId } });
  if (!row || row.tenantId !== tenantId) throw new Error("Connector not found");
  await db.integrationConnector.update({ where: { id: rowId }, data: { status: "TESTING" } });
  const result = await connector.healthCheck();
  const next: ConnectorStatus = result.ok ? "CONNECTED" : row.consecutiveFailures + 1 >= 3 ? "FAILED" : "DEGRADED";
  const updated = await db.integrationConnector.update({
    where: { id: rowId },
    data: {
      status: next,
      lastHealth: result.detail.slice(0, 300),
      lastHealthAt: new Date(),
      consecutiveFailures: result.ok ? 0 : row.consecutiveFailures + 1,
    },
    include: { credential: { select: { authType: true, expiresAt: true } } },
  });
  await publishEvent({
    eventType: result.ok ? "integration.health_changed" : "integration.health_changed",
    source: "tavyra.integrations.registry",
    tenantId,
    subject: `connector:${row.connectorId}`,
    actor: { type: "user", id: actorId },
    data: { ok: result.ok, latencyMs: result.latencyMs, detail: result.detail.slice(0, 200) },
  });
  await db.integrationAudit.create({
    data: { tenantId, actor: actorId, action: "connector.tested", target: rowId, detail: result.ok ? "ok" : result.detail.slice(0, 200) },
  });
  return { health: result, connector: serializeConnector(updated) };
}

export async function setConnectorSuspended(rowId: string, tenantId: string, suspended: boolean, actorId: string) {
  const row = await db.integrationConnector.findUnique({ where: { id: rowId } });
  if (!row || row.tenantId !== tenantId) throw new Error("Connector not found");
  const updated = await db.integrationConnector.update({
    where: { id: rowId },
    data: { suspended, status: suspended ? "SUSPENDED" : "DISCONNECTED" },
    include: { credential: { select: { authType: true, expiresAt: true } } },
  });
  await db.integrationAudit.create({
    data: { tenantId, actor: actorId, action: suspended ? "connector.suspended" : "connector.reactivated", target: rowId },
  });
  return serializeConnector(updated);
}

/** Capability discovery across a tenant's connectors. */
export async function discoverCapability(tenantId: string, capability: string) {
  const rows = await db.integrationConnector.findMany({ where: { tenantId, suspended: false } });
  return rows
    .filter((row) => (JSON.parse(row.capabilitiesJson || "[]") as string[]).includes(capability))
    .map((row) => ({ id: row.id, connectorId: row.connectorId, name: row.name, status: row.status, synthetic: row.synthetic }));
}

export function manifestFromRow(row: {
  connectorId: string; name: string; vendor: string; version: string;
  category: string; synthetic: boolean; configJson: string;
  capabilitiesJson: string; scopesJson: string;
}): ConnectorManifest {
  return {
    connectorId: row.connectorId,
    name: row.name,
    vendor: row.vendor,
    version: row.version,
    category: row.category as ConnectorManifest["category"],
    synthetic: row.synthetic,
    protocols: [],
    authTypes: [],
    capabilities: JSON.parse(row.capabilitiesJson || "[]"),
    requiredScopes: JSON.parse(row.scopesJson || "[]"),
    inboundEventTypes: [],
    outboundCommandTypes: [],
    dataClassification: "organization_private",
    rateLimitPerMinute: 60,
    documentation: "",
  };
}
