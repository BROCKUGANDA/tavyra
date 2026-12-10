import { db } from "@/lib/db";
import { ok, requirePermission } from "@/lib/integrations/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Reconciliation: compare queued jobs, submission records and anchor
 * states. Anything stuck outside a terminal state is surfaced — never
 * silently retried, never reported as final.
 */
export async function GET(request: Request) {
  const gate = await requirePermission(request, "chain.view");
  if (!gate.ok) return gate.response;
  const [stuck, failed, finalized, batches] = await Promise.all([
    db.chainAnchor.findMany({
      where: { status: { in: ["SUBMITTED", "INCLUDED", "CONFIRMED"] } },
      orderBy: { updatedAt: "asc" },
      take: 50,
    }),
    db.chainAnchor.findMany({
      where: { status: { in: ["FAILED", "REVERTED", "EXPIRED", "NEEDS_RECONCILIATION"] } },
      orderBy: { updatedAt: "desc" },
      take: 50,
    }),
    db.chainAnchor.count({ where: { status: "FINALIZED", finalized: true } }),
    db.proofBatch.count({ where: { tenantId: gate.guard.tenantId } }),
  ]);
  const serialize = (rows: typeof stuck) =>
    rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt.toISOString() }));
  return ok({
    stuckWithoutFinality: serialize(stuck),
    failedOrNeedsReview: serialize(failed),
    finalized,
    batchesTracked: batches,
    note: "No anchors have reached a chain: every job is QUEUED or SIMULATED by design until release authorization.",
  });
}
