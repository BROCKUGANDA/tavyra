import { db } from "@/lib/db";
import { can } from "@/lib/account-catalog";
import { requireAccount } from "@/lib/relay-auth";
import { apiProblem, apiSuccess } from "@/lib/api-response";
import { computeSlaState } from "@/lib/relay-intel";
import { consumeRateLimit } from "@/lib/server-rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Staff triage queue: SLA-enriched case rows with queue summary. */
export async function GET(request: Request) {
  const gate = await requireAccount(request);
  if (!gate.ok) return gate.response;
  if (!can(gate.account.role, "ops.view")) return apiProblem(403, "The triage queue requires operations access.");
  if (!await consumeRateLimit(`cases:triage:${gate.account.id}`, 120, 60_000)) {
    return apiProblem(429, "Too many triage requests — try again shortly.");
  }
  const url = new URL(request.url);
  const stage = url.searchParams.get("stage")?.trim();
  const priority = url.searchParams.get("priority")?.trim();
  const assigned = url.searchParams.get("assigned")?.trim();
  const archived = url.searchParams.get("archived") === "true";

  const rows = await db.case.findMany({
    where: {
      ...(stage ? { stage } : {}),
      ...(priority ? { priority } : {}),
      ...(archived ? { archivedAt: { not: null } } : { archivedAt: null }),
      ...(assigned === "unassigned" ? { assignedToId: null, assignedTeam: null } : assigned ? { assignedToId: assigned } : {}),
    },
    orderBy: [{ createdAt: "desc" }],
    take: 500,
    include: {
      owner: { select: { id: true, name: true, org: true } },
      tags: true,
      events: { orderBy: { createdAt: "desc" }, take: 3 },
      receipt: true,
    },
  });

  const enrich = rows.map((item) => ({
    ...item,
    sla: computeSlaState({ stage: item.stage, dueAt: item.dueAt, executedAt: item.executedAt, archivedAt: item.archivedAt }),
  }));
  const slaOrder: Record<string, number> = { overdue: 0, due_soon: 1, on_track: 2, breached: 3, met: 4 };
  enrich.sort((a, b) => {
    const slaDiff = (slaOrder[a.sla.state] ?? 9) - (slaOrder[b.sla.state] ?? 9);
    if (slaDiff !== 0) return slaDiff;
    const priorityRank: Record<string, number> = { critical: 0, elevated: 1, routine: 2 };
    const pDiff = (priorityRank[a.priority] ?? 9) - (priorityRank[b.priority] ?? 9);
    if (pDiff !== 0) return pDiff;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const summary = {
    total: enrich.length,
    byStage: enrich.reduce<Record<string, number>>((acc, item) => { acc[item.stage] = (acc[item.stage] ?? 0) + 1; return acc; }, {}),
    byPriority: enrich.reduce<Record<string, number>>((acc, item) => { acc[item.priority] = (acc[item.priority] ?? 0) + 1; return acc; }, {}),
    bySla: enrich.reduce<Record<string, number>>((acc, item) => { acc[item.sla.state] = (acc[item.sla.state] ?? 0) + 1; return acc; }, {}),
    unassigned: enrich.filter((item) => !item.assignedToId && !item.assignedTeam).length,
  };

  return apiSuccess({ cases: enrich, summary, generatedAt: new Date().toISOString() });
}
