import { db } from "@/lib/db";
import { can } from "@/lib/account-catalog";
import { requireAccount } from "@/lib/relay-auth";
import { caseDetailInclude } from "@/lib/case-mutations";
import { buildDossierHtml, buildDossierMarkdown, type ExportableCase } from "@/lib/case-export";
import { apiProblem, apiSuccess } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const gate = await requireAccount(request);
  if (!gate.ok) return gate.response;
  const staff = can(gate.account.role, "ops.view");
  const { id } = await context.params;
  const caseRecord = await db.case.findUnique({ where: { id }, include: caseDetailInclude });
  if (!caseRecord) return apiProblem(404, "Case not found.");
  if (!staff && caseRecord.ownerId !== gate.account.id) return apiProblem(403, "You do not have access to this case.");
  const comments = staff ? caseRecord.comments : caseRecord.comments.filter((comment) => comment.visibility !== "staff");
  const dossierCase = { ...caseRecord, comments } as unknown as ExportableCase;
  const format = new URL(request.url).searchParams.get("format") ?? "html";

  if (format === "json") {
    return apiSuccess({ dossier: dossierCase });
  }
  if (format === "markdown" || format === "md") {
    return new Response(buildDossierMarkdown(dossierCase), {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Cache-Control": "private, no-store",
        "Content-Disposition": `inline; filename="case-${caseRecord.ref}.md"`,
      },
    });
  }
  return new Response(buildDossierHtml(dossierCase), {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "Content-Disposition": `inline; filename="case-${caseRecord.ref}.html"`,
    },
  });
}
