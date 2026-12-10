import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";

/**
 * TAVYRA Integration Fabric — synchronization engine primitives.
 *
 * Cursor persistence, idempotent ingestion via the external-ID cross
 * reference, reconciliation with discrepancy reports, and backoff math.
 * No unbounded full downloads: every stream carries a cursor.
 */

export async function getCursor(connectorId: string, tenantId: string, stream: string): Promise<string | null> {
  const row = await db.syncCursor.findUnique({
    where: { tenantId_connectorId_stream: { tenantId, connectorId, stream } },
  });
  return row?.cursor ?? null;
}

export async function setCursor(connectorId: string, tenantId: string, stream: string, cursor: string) {
  return db.syncCursor.upsert({
    where: { tenantId_connectorId_stream: { tenantId, connectorId, stream } },
    create: { connectorId, tenantId, stream, cursor },
    update: { cursor },
  });
}

/**
 * Idempotent ingest: returns the existing TAVYRA id when this external
 * record was already mapped, otherwise calls `create` and records the
 * cross-reference. External IDs are never confused with TAVYRA IDs.
 */
export async function ingestExternal<T>(input: {
  tenantId: string;
  provider: string;
  externalType: string;
  externalId: string;
  tavyraType: string;
  mappingVersion?: string;
  create: () => Promise<{ tavyraId: string }>;
}): Promise<{ tavyraId: string; duplicate: boolean }> {
  const key = {
    tenantId_provider_externalType_externalId: {
      tenantId: input.tenantId,
      provider: input.provider,
      externalType: input.externalType,
      externalId: input.externalId,
    },
  };
  const pendingPrefix = "__tavyra_pending__:";
  const waitForCompletion = async (id: string) => {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const row = await db.externalIdMap.findUnique({ where: { id } });
      if (!row) return { status: "missing" as const };
      if (!row.tavyraId.startsWith(pendingPrefix)) return { status: "complete" as const, row };
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    return { status: "pending" as const };
  };
  const existing = await db.externalIdMap.findUnique({ where: key });
  if (existing) {
    const result = await waitForCompletion(existing.id);
    if (result.status === "complete") return { tavyraId: result.row.tavyraId, duplicate: true };
    if (result.status === "pending") throw new Error("External record ingestion is already in progress");
  }

  const pendingId = `${pendingPrefix}${randomUUID()}`;
  const reservation = await db.externalIdMap.upsert({
    where: key,
    create: {
      tenantId: input.tenantId,
      provider: input.provider,
      externalType: input.externalType,
      externalId: input.externalId,
      tavyraType: input.tavyraType,
      tavyraId: pendingId,
      mappingVersion: input.mappingVersion ?? "1.0.0",
    },
    update: {},
  });
  if (reservation.tavyraId !== pendingId) {
    const result = await waitForCompletion(reservation.id);
    if (result.status === "complete") return { tavyraId: result.row.tavyraId, duplicate: true };
    throw new Error("External record ingestion is already in progress");
  }

  const created = await input.create();
  if (!created.tavyraId.trim()) {
    throw new Error("External record creator returned an empty TAVYRA id; reconciliation is required before retrying");
  }
  try {
    await db.externalIdMap.update({ where: { id: reservation.id }, data: { tavyraId: created.tavyraId } });
  } catch {
    throw new Error("External record was created but its TAVYRA mapping could not be persisted; reconciliation is required before retrying");
  }
  return { tavyraId: created.tavyraId, duplicate: false };
}

export interface ReconcilePair {
  externalId: string;
  externalStatus: string;
  tavyraStatus: string;
}

/**
 * Compare external truth against TAVYRA truth. Both values are preserved
 * in the discrepancy report; nothing is silently overwritten here.
 */
export function reconcileStatuses(
  pairs: ReconcilePair[],
  equivalent: (external: string, tavyra: string) => boolean,
): { checked: number; discrepancies: string[] } {
  const discrepancies: string[] = [];
  for (const pair of pairs) {
    if (!equivalent(pair.externalStatus, pair.tavyraStatus)) {
      discrepancies.push(
        `${pair.externalId}: external=${pair.externalStatus} tavyra=${pair.tavyraStatus}`,
      );
    }
  }
  return { checked: pairs.length, discrepancies };
}

/** Exponential backoff with jitter, capped at one hour. */
export function backoffMs(attempt: number, baseMs = 1000): number {
  const capped = Math.min(attempt, 10);
  return Math.min(3_600_000, baseMs * 2 ** capped + Math.floor(Math.random() * 500));
}
