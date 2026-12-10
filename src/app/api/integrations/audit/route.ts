import { db } from "@/lib/db";
import { ok, requirePermission } from "@/lib/integrations/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Integration security + operational audit history. */
export async function GET(request: Request) {
  const gate = await requirePermission(request, "integrations.view");
  if (!gate.ok) return gate.response;
  const rows = await db.integrationAudit.findMany({
    where: { tenantId: gate.guard.tenantId },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return ok({ audit: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })) });
}
