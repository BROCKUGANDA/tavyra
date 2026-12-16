import { db } from "@/lib/db";
import { requirePermissionAccount } from "@/lib/relay-auth";
import { apiProblem } from "@/lib/api-response";
import { analyticsToCsv, summarizeAdvanced } from "@/lib/analytics-advanced";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const gate = await requirePermissionAccount(request, "analytics.view", { message: "Analytics export is staff-only." });
  if (!gate.ok) return gate.response;
  const format = (new URL(request.url).searchParams.get("format") ?? "csv").toLowerCase();
  if (!["csv", "json"].includes(format)) return apiProblem(422, "format must be csv or json.");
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
  const stamp = new Date().toISOString().slice(0, 10);
  if (format === "json") {
    return new Response(JSON.stringify({ exportedAt: new Date().toISOString(), ...summary }, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="tavyra-analytics-${stamp}.json"`,
        "Cache-Control": "private, no-store",
      },
    });
  }
  return new Response(analyticsToCsv(summary), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="tavyra-analytics-${stamp}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
