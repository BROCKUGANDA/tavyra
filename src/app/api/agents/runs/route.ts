import { db } from "@/lib/db";
import { requirePermissionAccount } from "@/lib/relay-auth";
import { apiSuccess } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Agent run explorer: recent persisted runs plus stage benchmarks. */
export async function GET(request: Request) {
  const gate = await requirePermissionAccount(request, "ops.view");
  if (!gate.ok) return gate.response;
  const url = new URL(request.url);
  const status = url.searchParams.get("status")?.trim();
  const agent = url.searchParams.get("agent")?.trim();
  const [runs, benchmarks] = await Promise.all([
    db.agentRun.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(agent ? { agent } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        steps: { orderBy: { createdAt: "asc" }, select: { stage: true, status: true, confidence: true, abstained: true, startedAt: true, completedAt: true } },
        toolInvocations: { select: { tool: true, actionClass: true, status: true, policyAllowed: true, latencyMs: true } },
        _count: { select: { steps: true, toolInvocations: true, checkpoints: true } },
      },
    }),
    db.agentStep.groupBy({
      by: ["agent", "stage", "status"],
      _count: { _all: true },
      _avg: { confidence: true },
      orderBy: [{ agent: "asc" }, { stage: "asc" }],
    }),
  ]);
  return apiSuccess({
    runs,
    benchmarks: benchmarks.map((row) => ({
      agent: row.agent,
      stage: row.stage,
      status: row.status,
      count: row._count._all,
      averageConfidence: row._avg.confidence,
    })),
  });
}
