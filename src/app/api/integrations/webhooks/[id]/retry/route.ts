import { db } from "@/lib/db";
import { ok, requirePermission } from "@/lib/integrations/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/** Requeue a failed or suspended outbound webhook delivery for the next dispatcher pass. */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requirePermission(request, "integrations.manage");
  if (!gate.ok) return gate.response;
  const { id } = await context.params;
  const delivery = await db.webhookDelivery.findFirst({ where: { id, tenantId: gate.guard.tenantId } });
  if (!delivery) return ok({ error: "Webhook delivery not found." }, 404);
  if (delivery.direction !== "outbound") return ok({ error: "Only outbound deliveries can be retried." }, 400);
  if (!["failed", "suspended"].includes(delivery.status)) return ok({ error: `Delivery status "${delivery.status}" is not retryable.` }, 409);
  const updated = await db.webhookDelivery.update({
    where: { id: delivery.id },
    data: { status: "received", attempts: 0, nextRetryAt: null, error: null },
  });
  await db.integrationAudit.create({
    data: {
      tenantId: gate.guard.tenantId,
      actor: gate.guard.account.id,
      action: "webhook.delivery_retried",
      target: delivery.id,
      detail: `Requeued outbound delivery for ${delivery.target}; previous status ${delivery.status}.`,
    },
  });
  return ok({ delivery: updated, note: "Delivery requeued; the dispatcher will attempt it on the next pass." });
}
