import { db } from "@/lib/db";
import { expiringCredentials } from "@/lib/integrations/vault";
import { ok, requirePermission } from "@/lib/integrations/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Fabric health: connector states, failure streaks, delivery mix, expiring credentials. */
export async function GET(request: Request) {
  const gate = await requirePermission(request, "integrations.view");
  if (!gate.ok) return gate.response;
  const tenantId = gate.guard.tenantId;
  const [connectors, receipts, deliveries, events, expiring] = await Promise.all([
    db.integrationConnector.findMany({ where: { tenantId } }),
    db.commandReceipt.groupBy({ by: ["status"], where: { tenantId }, _count: { status: true } }),
    db.webhookDelivery.groupBy({ by: ["status"], where: { tenantId }, _count: { status: true } }),
    db.integrationEvent.groupBy({ by: ["status"], where: { tenantId }, _count: { status: true } }),
    expiringCredentials(tenantId),
  ]);
  const countBy = (rows: Array<{ status: string; _count: { status: number } }>) =>
    Object.fromEntries(rows.map((r) => [r.status, r._count.status]));
  return ok({
    totals: {
      connectors: connectors.length,
      connected: connectors.filter((c) => c.status === "CONNECTED").length,
      degraded: connectors.filter((c) => c.status === "DEGRADED" || c.status === "FAILED").length,
      authExpired: connectors.filter((c) => c.status === "AUTH_EXPIRED").length,
      suspended: connectors.filter((c) => c.suspended).length,
      synthetic: connectors.filter((c) => c.synthetic).length,
    },
    receiptMix: countBy(receipts),
    deliveryMix: countBy(deliveries),
    eventMix: countBy(events),
    expiringCredentials: expiring,
  });
}
