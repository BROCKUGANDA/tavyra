import { z } from "zod";
import { db } from "@/lib/db";
import { hashSecret, newWebhookSecret } from "@/lib/integrations/webhooks";
import { ok, parseJsonBody, requirePermission } from "@/lib/integrations/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Webhook endpoints + recent delivery history. */
export async function GET(request: Request) {
  const gate = await requirePermission(request, "integrations.view");
  if (!gate.ok) return gate.response;
  const [endpoints, deliveries] = await Promise.all([
    db.webhookEndpoint.findMany({
      where: { tenantId: gate.guard.tenantId },
      orderBy: { createdAt: "desc" },
      select: { id: true, provider: true, active: true, failures: true, createdAt: true, updatedAt: true },
    }),
    db.webhookDelivery.findMany({
      where: { tenantId: gate.guard.tenantId },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);
  return ok({
    endpoints: endpoints.map((e) => ({ ...e, createdAt: e.createdAt.toISOString(), updatedAt: e.updatedAt.toISOString() })),
    deliveries: deliveries.map((d) => ({
      ...d,
      nextRetryAt: d.nextRetryAt?.toISOString() ?? null,
      createdAt: d.createdAt.toISOString(),
      updatedAt: d.updatedAt.toISOString(),
    })),
  });
}

const createSchema = z.object({ provider: z.string().min(1).max(120) });

/**
 * Register an inbound endpoint. The signing secret is returned exactly once
 * — it is stored as a hash and can never be read back.
 */
export async function POST(request: Request) {
  const gate = await requirePermission(request, "integrations.manage");
  if (!gate.ok) return gate.response;
  const parsedBody = await parseJsonBody(request, createSchema);
  if (!parsedBody.ok) return parsedBody.response;
  const body = parsedBody.data;
  const secret = newWebhookSecret();
  const endpoint = await db.webhookEndpoint.create({
    data: { provider: body.provider, tenantId: gate.guard.tenantId, secretHash: hashSecret(secret) },
  });
  await db.integrationAudit.create({
    data: { tenantId: gate.guard.tenantId, actor: gate.guard.account.id, action: "webhook.registered", target: endpoint.id, detail: body.provider },
  });
  return ok(
    {
      endpoint: { id: endpoint.id, provider: endpoint.provider, active: endpoint.active },
      secret,
      note: "Store this secret in the provider now — it is never shown again.",
    },
    201,
  );
}
