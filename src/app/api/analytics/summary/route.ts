import { db } from "@/lib/db";
import { ok, requirePermission } from "@/lib/integrations/guard";
import { summarizeCases, summarizeResolutionMinutes } from "@/lib/analytics-summary";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Live registry aggregates for staff analytics (analytics.view).
 *
 * Aggregates only — no titles, descriptions or owner identities leave this
 * route. Bounded reads (latest 5,000 cases / resolution events); mediation
 * medians are computed over those windows and labelled as such by the UI.
 */
export async function GET(request: Request) {
  const gate = await requirePermission(request, "analytics.view");
  if (!gate.ok) return gate.response;

  const [cases, resolutionEvents] = await Promise.all([
    db.case.findMany({
      select: { id: true, stage: true, priority: true, category: true, createdAt: true, executedAt: true, duplicateOfRef: true },
      orderBy: { createdAt: "desc" },
      take: 5000,
    }),
    db.caseEvent.findMany({
      where: { action: "Resolution verified" },
      select: { caseId: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 5000,
    }),
  ]);

  const summary = summarizeCases(cases, resolutionEvents);
  summary.medianIntakeToResolutionMinutes = summarizeResolutionMinutes(
    new Map(cases.map((c) => [c.id, c.createdAt])),
    resolutionEvents,
  );

  return ok({
    ...summary,
    generatedAt: new Date().toISOString(),
    window: { maxCases: 5000, maxResolutionEvents: 5000 },
    scope: "All registered cases; staff aggregate only — no per-case or personal data.",
  });
}
