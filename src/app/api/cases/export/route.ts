import { db } from "@/lib/db";
import { can } from "@/lib/account-catalog";
import { requireAccount } from "@/lib/relay-auth";
import { apiProblem } from "@/lib/api-response";
import { casesToCsv, type ExportableCase } from "@/lib/case-export";
import { consumeRateLimit } from "@/lib/server-rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const gate = await requireAccount(request);
  if (!gate.ok) return gate.response;
  const { account } = gate;
  const staff = can(account.role, "ops.view");
  if (!staff && !can(account.role, "cases.view")) return apiProblem(403, "Your role does not include case access.");
  if (!await consumeRateLimit(`cases:export:${account.id}`, 20, 10 * 60_000)) {
    return apiProblem(429, "Export limit reached — try again later.");
  }
  const url = new URL(request.url);
  const format = (url.searchParams.get("format") ?? "csv").toLowerCase();
  if (!["csv", "json"].includes(format)) return apiProblem(422, "format must be csv or json.");
  const q = url.searchParams.get("q")?.trim();
  const stage = url.searchParams.get("stage")?.trim();
  const priority = url.searchParams.get("priority")?.trim();
  const category = url.searchParams.get("category")?.trim();
  const archived = url.searchParams.get("archived");
  const where: {
    ownerId?: string;
    stage?: string;
    priority?: string;
    category?: string;
    archivedAt?: null | { not: null };
    OR?: Array<Record<string, unknown>>;
  } = staff ? {} : { ownerId: account.id };
  if (q) {
    where.OR = [
      { ref: { contains: q, mode: "insensitive" } },
      { title: { contains: q, mode: "insensitive" } },
      { location: { contains: q, mode: "insensitive" } },
    ];
  }
  if (stage) where.stage = stage;
  if (priority) where.priority = priority;
  if (category) where.category = category;
  if (archived === "true") where.archivedAt = { not: null };
  if (archived === "false") where.archivedAt = null;

  try {
    const cases = await db.case.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      take: 5000,
      include: {
        owner: { select: { id: true, name: true, org: true } },
        tags: true,
        comments: { orderBy: { createdAt: "desc" }, take: 50 },
        evidence: { orderBy: { createdAt: "desc" } },
        feedback: true,
        events: { orderBy: { sequence: "asc" } },
        receipt: true,
      },
    });
    const exportable = cases as unknown as ExportableCase[];
    const stamp = new Date().toISOString().slice(0, 10);
    if (format === "json") {
      return new Response(JSON.stringify({
        exportedAt: new Date().toISOString(),
        scope: staff ? "staff-visible registry" : "own cases",
        count: exportable.length,
        cases: exportable,
      }, null, 2), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="tavyra-cases-${stamp}.json"`,
          "Cache-Control": "private, no-store",
        },
      });
    }
    return new Response(casesToCsv(exportable), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="tavyra-cases-${stamp}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("[api/cases/export] GET failed", { code: error instanceof Error ? error.name : "UnknownError" });
    return apiProblem(500, "The export could not be generated — try again shortly.");
  }
}
