import { z } from "zod";
import { db } from "@/lib/db";
import { can } from "@/lib/account-catalog";
import { requireAccount } from "@/lib/relay-auth";
import { appendCaseEventTx } from "@/lib/case-mutations";
import { apiProblem, apiSuccess } from "@/lib/api-response";
import { BodyLimitError, readLimitedText } from "@/lib/server-request";
import { consumeRateLimit } from "@/lib/server-rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

const feedbackSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional().default(""),
}).strict();

export async function GET(request: Request, context: RouteContext) {
  const gate = await requireAccount(request);
  if (!gate.ok) return gate.response;
  const staff = can(gate.account.role, "ops.view");
  const { id } = await context.params;
  const caseRecord = await db.case.findUnique({ where: { id }, select: { id: true, ownerId: true } });
  if (!caseRecord || (!staff && caseRecord.ownerId !== gate.account.id)) return apiProblem(404, "Case not found.");
  const feedback = await db.caseFeedback.findMany({ where: { caseId: id }, orderBy: { createdAt: "desc" } });
  return apiSuccess({ feedback });
}

export async function POST(request: Request, context: RouteContext) {
  const gate = await requireAccount(request, { sameOrigin: true });
  if (!gate.ok) return gate.response;
  const { account } = gate;
  if (!await consumeRateLimit(`case:feedback:${account.id}`, 20, 60_000)) {
    return apiProblem(429, "Too many feedback requests — try again shortly.");
  }
  const contentType = request.headers.get("content-type")?.split(";")[0]?.trim();
  if (contentType !== "application/json") return apiProblem(415, "Expected application/json.");
  let raw: unknown;
  try {
    raw = JSON.parse(await readLimitedText(request, 8_192));
  } catch (error) {
    if (error instanceof BodyLimitError) return apiProblem(413, error.message);
    return apiProblem(400, "Malformed JSON request.");
  }
  const parsed = feedbackSchema.safeParse(raw);
  if (!parsed.success) return apiProblem(422, parsed.error.issues[0]?.message ?? "Rating must be between 1 and 5.");
  const { id } = await context.params;
  const caseRecord = await db.case.findUnique({ where: { id }, select: { id: true, ownerId: true, stage: true } });
  if (!caseRecord) return apiProblem(404, "Case not found.");
  if (caseRecord.ownerId !== account.id) return apiProblem(403, "Only the case reporter can leave feedback.");
  if (!["executed", "resolved"].includes(caseRecord.stage)) {
    return apiProblem(409, "Feedback opens once the case has been executed or resolved.");
  }

  try {
    const member = await db.member.findUnique({ where: { id: account.id }, select: { id: true } });
    if (!member) return apiProblem(403, "Feedback requires a registered contributor account.");
    const result = await db.$transaction(async (tx) => {
      const feedback = await tx.caseFeedback.upsert({
        where: { caseId_memberId: { caseId: id, memberId: member.id } },
        create: { caseId: id, memberId: member.id, rating: parsed.data.rating, comment: parsed.data.comment || null },
        update: { rating: parsed.data.rating, comment: parsed.data.comment || null },
      });
      const event = await appendCaseEventTx(tx, id, {
        actor: account.name,
        action: "Reporter feedback recorded",
        tool: "case.feedback",
        detail: `Rating ${parsed.data.rating}/5${parsed.data.comment ? `: ${parsed.data.comment.slice(0, 200)}` : ""}.`,
      });
      return { feedback, updated: event.updated };
    });
    return apiSuccess({ feedback: result.feedback }, 201);
  } catch (error) {
    console.error("[api/cases/:id/feedback] POST failed", { code: error instanceof Error ? error.name : "UnknownError" });
    return apiProblem(500, "Feedback could not be saved — try again shortly.");
  }
}
