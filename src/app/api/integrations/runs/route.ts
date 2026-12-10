import { db } from "@/lib/db";
import { deadLetters } from "@/lib/integrations/bus";
import { ok, requirePermission } from "@/lib/integrations/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Execution history: receipts, webhook deliveries, dead letters. */
export async function GET(request: Request) {
  const gate = await requirePermission(request, "integrations.view");
  if (!gate.ok) return gate.response;
  const [receipts, deliveries, letters] = await Promise.all([
    db.commandReceipt.findMany({
      where: { tenantId: gate.guard.tenantId },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    db.webhookDelivery.findMany({
      where: { tenantId: gate.guard.tenantId },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    deadLetters(gate.guard.tenantId, 50),
  ]);
  return ok({
    receipts: receipts.map((r) => ({
      ...r, approvedAt: r.approvedAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt.toISOString(),
    })),
    deliveries: deliveries.map((d) => ({
      ...d, nextRetryAt: d.nextRetryAt?.toISOString() ?? null,
      createdAt: d.createdAt.toISOString(), updatedAt: d.updatedAt.toISOString(),
    })),
    deadLetters: letters.map((l) => ({ ...l, createdAt: l.createdAt.toISOString(), updatedAt: l.updatedAt.toISOString() })),
  });
}
