import { db } from "@/lib/db";
import { requirePermissionAccount } from "@/lib/relay-auth";
import { apiSuccess } from "@/lib/api-response";
import { summarizeAdvanced } from "@/lib/analytics-advanced";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Advanced staff analytics: SLA, funnel, aging, workload, language/sentiment and feedback. */
export async function GET(request: Request) {
  const gate = await requirePermissionAccount(request, "analytics.view", { message: "Analytics is staff-only." });
  if (!gate.ok) return gate.response;
  const [cases, feedback] = await Promise.all([
    db.case.findMany({
      take: 5000,
      orderBy: { createdAt: "desc" },
      select: {
        id: true, stage: true, priority: true, category: true, createdAt: true, executedAt: true,
        dueAt: true, archivedAt: true, escalatedAt: true, reopenedCount: true,
        assignedToId: true, assignedTeam: true, language: true, sentiment: true,
        duplicateOfRef: true, resolutionOutcome: true, tags: { select: { tag: true } },
      },
    }),
    db.caseFeedback.findMany({ take: 5000, orderBy: { createdAt: "desc" }, select: { caseId: true, rating: true, createdAt: true } }),
  ]);
  const summary = summarizeAdvanced(cases, feedback);
  return apiSuccess({
    ...summary,
    generatedAt: new Date().toISOString(),
    window: { maxCases: 5000, maxFeedback: 5000 },
    scope: "All registered cases; staff aggregates only — no personal data.",
  });
}
