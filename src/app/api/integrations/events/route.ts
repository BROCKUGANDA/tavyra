import { z } from "zod";
import { db } from "@/lib/db";
import { deadLetters, dispatchPending, requeue } from "@/lib/integrations/bus";
import { ok, parseJsonBody, requirePermission } from "@/lib/integrations/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Event log (outbox + inbox history). ?view=deadletters lists the DLQ. */
export async function GET(request: Request) {
  const gate = await requirePermission(request, "integrations.view");
  if (!gate.ok) return gate.response;
  const url = new URL(request.url);
  if (url.searchParams.get("view") === "deadletters") {
    return ok({ deadLetters: await deadLetters(gate.guard.tenantId) });
  }
  const status = url.searchParams.get("status") ?? undefined;
  const type = url.searchParams.get("type") ?? undefined;
  const rows = await db.integrationEvent.findMany({
    where: { tenantId: gate.guard.tenantId, ...(status ? { status } : {}), ...(type ? { eventType: type } : {}) },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      eventId: true, eventType: true, source: true, subject: true,
      correlationId: true, actorType: true, actorId: true,
      status: true, attempts: true, lastError: true, createdAt: true,
    },
  });
  return ok({
    events: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
  });
}

const postSchema = z.object({ action: z.enum(["dispatch", "requeue"]), eventId: z.string().optional() });

/** Dispatch pending outbox rows, or requeue one dead letter. */
export async function POST(request: Request) {
  const gate = await requirePermission(request, "integrations.manage");
  if (!gate.ok) return gate.response;
  const parsedBody = await parseJsonBody(request, postSchema);
  if (!parsedBody.ok) return parsedBody.response;
  const body = parsedBody.data;
  if (body.action === "dispatch") {
    return ok({ result: await dispatchPending(100) });
  }
  if (!body.eventId) return ok({ error: "eventId required" }, 400);
  const row = await requeue(body.eventId, gate.guard.tenantId);
  if (!row) return ok({ error: "Dead letter not found" }, 404);
  return ok({ requeued: row.eventId });
}
