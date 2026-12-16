import { db } from "@/lib/db";
import { requirePermissionAccount } from "@/lib/relay-auth";
import { apiSuccess } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Staff audit trail: chained case events and integration-fabric audit rows. */
export async function GET(request: Request) {
  const gate = await requirePermissionAccount(request, "ops.view");
  if (!gate.ok) return gate.response;
  const [caseEvents, integrationAudit] = await Promise.all([
    db.caseEvent.findMany({
      orderBy: { createdAt: "desc" },
      take: 150,
      select: {
        id: true, sequence: true, actor: true, action: true, detail: true, tool: true,
        previousHash: true, hash: true, createdAt: true,
        case: { select: { id: true, ref: true, title: true } },
      },
    }),
    db.integrationAudit.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);
  return apiSuccess({ caseEvents, integrationAudit, generatedAt: new Date().toISOString() });
}
