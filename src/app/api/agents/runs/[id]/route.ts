import { db } from "@/lib/db";
import { requirePermissionAccount } from "@/lib/relay-auth";
import { apiProblem, apiSuccess } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const gate = await requirePermissionAccount(request, "ops.view");
  if (!gate.ok) return gate.response;
  const { id } = await context.params;
  const run = await db.agentRun.findUnique({
    where: { id },
    include: {
      steps: { orderBy: { createdAt: "asc" } },
      toolInvocations: { orderBy: { createdAt: "asc" } },
      checkpoints: { orderBy: { createdAt: "asc" } },
      case: { select: { id: true, ref: true, title: true, stage: true, status: true } },
    },
  });
  if (!run) return apiProblem(404, "Agent run not found.");
  return apiSuccess({ run });
}
