import { z } from "zod";
import { db } from "@/lib/db";
import { can } from "@/lib/account-catalog";
import { requireAccount } from "@/lib/relay-auth";
import { appendCaseEventTx, caseDetailInclude } from "@/lib/case-mutations";
import { apiProblem, apiSuccess } from "@/lib/api-response";
import { BodyLimitError, readLimitedText } from "@/lib/server-request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

const linkSchema = z.object({
  linkedRef: z.string().trim().min(3).max(80),
  relation: z.enum(["related", "duplicate", "blocks"]).default("related"),
}).strict();

export async function GET(request: Request, context: RouteContext) {
  const gate = await requireAccount(request);
  if (!gate.ok) return gate.response;
  const staff = can(gate.account.role, "ops.view");
  const { id } = await context.params;
  const caseRecord = await db.case.findUnique({ where: { id }, select: { id: true, ownerId: true } });
  if (!caseRecord || (!staff && caseRecord.ownerId !== gate.account.id)) return apiProblem(404, "Case not found.");
  const links = await db.caseLink.findMany({
    where: { caseId: id },
    include: { linkedCase: { select: { id: true, ref: true, title: true, status: true, stage: true } } },
    orderBy: { createdAt: "desc" },
  });
  return apiSuccess({ links });
}

export async function POST(request: Request, context: RouteContext) {
  const gate = await requireAccount(request, { sameOrigin: true });
  if (!gate.ok) return gate.response;
  if (!can(gate.account.role, "ops.view")) return apiProblem(403, "Linking cases requires operations access.");
  const contentType = request.headers.get("content-type")?.split(";")[0]?.trim();
  if (contentType !== "application/json") return apiProblem(415, "Expected application/json.");
  let raw: unknown;
  try {
    raw = JSON.parse(await readLimitedText(request, 8_192));
  } catch (error) {
    if (error instanceof BodyLimitError) return apiProblem(413, error.message);
    return apiProblem(400, "Malformed JSON request.");
  }
  const parsed = linkSchema.safeParse(raw);
  if (!parsed.success) return apiProblem(422, parsed.error.issues[0]?.message ?? "Invalid case link.");
  const { id } = await context.params;
  const [source, target] = await Promise.all([
    db.case.findUnique({ where: { id }, select: { id: true, ref: true } }),
    db.case.findUnique({ where: { ref: parsed.data.linkedRef.toUpperCase() }, select: { id: true, ref: true } }),
  ]);
  if (!source) return apiProblem(404, "Case not found.");
  if (!target) return apiProblem(404, "Linked case reference not found.");
  if (target.id === source.id) return apiProblem(422, "A case cannot be linked to itself.");

  try {
    const result = await db.$transaction(async (tx) => {
      const link = await tx.caseLink.upsert({
        where: { caseId_linkedCaseId_relation: { caseId: id, linkedCaseId: target.id, relation: parsed.data.relation } },
        create: { caseId: id, linkedCaseId: target.id, relation: parsed.data.relation },
        update: {},
      });
      const event = await appendCaseEventTx(tx, id, {
        actor: gate.account.name,
        action: parsed.data.relation === "duplicate" ? "Duplicate reference linked" : "Case link recorded",
        tool: "case.link",
        detail: `Linked ${target.ref} as ${parsed.data.relation}.`,
      }, parsed.data.relation === "duplicate" ? { duplicateOfRef: target.ref } : {});
      return { link, updated: event.updated };
    });
    const refreshed = await db.case.findUnique({ where: { id }, include: caseDetailInclude });
    return apiSuccess({ link: result.link, case: refreshed ?? result.updated }, 201);
  } catch (error) {
    console.error("[api/cases/:id/links] POST failed", { code: error instanceof Error ? error.name : "UnknownError" });
    return apiProblem(500, "The case link could not be saved — try again shortly.");
  }
}
