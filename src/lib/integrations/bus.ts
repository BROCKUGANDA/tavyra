import { db } from "@/lib/db";
import { KNOWN_EVENT_TYPES } from "./events";

/**
 * TAVYRA Integration Fabric — in-process event bus over the durable outbox.
 *
 * Handlers are idempotent by construction: a row flips to `consumed` only
 * after the handler succeeds, and a failed row lands in the dead-letter
 * state (`failed`) with the error preserved. One poisoned event or one
 * failed connector can never take down the core application — dispatch
 * isolates every handler call.
 */

export type EventHandler = (event: {
  id: string;
  eventId: string;
  eventType: string;
  tenantId: string;
  subject: string;
  actorId: string;
  data: Record<string, unknown>;
}) => Promise<void> | void;

const handlers = new Map<string, EventHandler[]>();

export function subscribe(eventType: string, handler: EventHandler): () => void {
  if (!KNOWN_EVENT_TYPES.has(eventType)) {
    throw new Error(`Cannot subscribe to unknown event type: ${eventType}`);
  }
  const list = handlers.get(eventType) ?? [];
  list.push(handler);
  handlers.set(eventType, list);
  return () => {
    const current = handlers.get(eventType) ?? [];
    handlers.set(
      eventType,
      current.filter((h) => h !== handler),
    );
  };
}

/** Test/ops helper — drop all in-process subscriptions. */
export function clearSubscriptions(): void {
  handlers.clear();
}

export interface DispatchResult {
  processed: number;
  consumed: number;
  failed: number;
}

/**
 * Drain published rows (oldest first). Each handler runs in isolation;
 * a throwing handler fails only its own event row.
 */
export async function dispatchPending(limit = 100): Promise<DispatchResult> {
  const rows = await db.integrationEvent.findMany({
    where: { status: "published" },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
  let consumed = 0;
  let failed = 0;
  for (const row of rows) {
    const eventHandlers = handlers.get(row.eventType) ?? [];
    try {
      const data = JSON.parse(row.dataJson || "{}") as Record<string, unknown>;
      for (const handler of eventHandlers) {
        await handler({
          id: row.id,
          eventId: row.eventId,
          eventType: row.eventType,
          tenantId: row.tenantId,
          subject: row.subject,
          actorId: row.actorId,
          data,
        });
      }
      await db.integrationEvent.update({
        where: { id: row.id },
        data: { status: "consumed", attempts: row.attempts + 1, lastError: null },
      });
      consumed += 1;
    } catch (error) {
      await db.integrationEvent.update({
        where: { id: row.id },
        data: {
          status: "failed",
          attempts: row.attempts + 1,
          lastError: error instanceof Error ? error.message.slice(0, 500) : "unknown",
        },
      });
      failed += 1;
    }
  }
  return { processed: rows.length, consumed, failed };
}

/** Dead-letter queue listing for operators. */
export function deadLetters(tenantId: string, limit = 50) {
  return db.integrationEvent.findMany({
    where: { tenantId, status: "failed" },
    orderBy: { updatedAt: "desc" },
    take: limit,
    select: {
      eventId: true,
      eventType: true,
      subject: true,
      attempts: true,
      lastError: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

/** Requeue a dead letter for one more delivery attempt. */
export async function requeue(eventId: string, tenantId: string) {
  const row = await db.integrationEvent.findUnique({ where: { eventId } });
  if (!row || row.tenantId !== tenantId || row.status !== "failed") return null;
  return db.integrationEvent.update({
    where: { id: row.id },
    data: { status: "published", lastError: null },
  });
}
