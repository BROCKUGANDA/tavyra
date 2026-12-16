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

const commentSchema = z.object({
  body: z.string().trim().min(1).max(2000),
  visibility: z.enum(["participants", "staff"]).optional(),
}).strict();

async function accessibleCase(id: string, accountId: string, staff: boolean) {
  const caseRecord = await db.case.findUnique({ where: { id }, select: { id: true, ownerId: true } });
  if (!caseRecord) return null;
  if (!staff && caseRecord.ownerId !== accountId) return null;
  return caseRecord;
}

export async function GET(request: Request, context: RouteContext) {
  const gate = await requireAccount(request);
  if (!gate.ok) return gate.response;
  const staff = can(gate.account.role, "ops.view");
  const { id } = await context.params;
  if (!await accessibleCase(id, gate.account.id, staff)) return apiProblem(404, "Case not found.");
  const comments = await db.caseComment.findMany({
    where: {
      caseId: id,
      ...(staff ? {} : { visibility: { not: "staff" } }),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return apiSuccess({ comments });
}

export async function POST(request: Request, context: RouteContext) {
  const gate = await requireAccount(request, { sameOrigin: true });
  if (!gate.ok) return gate.response;
  const { account } = gate;
  const staff = can(account.role, "ops.view");
  if (!staff && !can(account.role, "cases.view")) return apiProblem(403, "Your role cannot comment on cases.");
  if (!await consumeRateLimit(`case:comment:${account.id}`, 30, 60_000)) {
    return apiProblem(429, "Too many comments — try again shortly.");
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
  const parsed = commentSchema.safeParse(raw);
  if (!parsed.success) return apiProblem(422, parsed.error.issues[0]?.message ?? "Invalid comment.");
  const { id } = await context.params;
  const caseRecord = await accessibleCase(id, account.id, staff);
  if (!caseRecord) return apiProblem(404, "Case not found.");
  const visibility = parsed.data.visibility ?? (staff ? "staff" : "participants");
  if (visibility === "staff" && !staff) return apiProblem(403, "Staff comments require staff access.");

  try {
    const result = await db.$transaction(async (tx) => {
      const comment = await tx.caseComment.create({
        data: {
          caseId: id,
          authorId: account.id,
          authorName: account.name,
          body: parsed.data.body,
          visibility,
        },
      });
      const event = await appendCaseEventTx(tx, id, {
        actor: account.name,
        action: visibility === "staff" ? "Staff comment added" : "Comment added",
        tool: "case.comment",
        detail: parsed.data.body.slice(0, 240),
      });
      return { comment, updated: event.updated };
    });
    return apiSuccess({ comment: result.comment }, 201);
  } catch (error) {
    console.error("[api/cases/:id/comments] POST failed", { code: error instanceof Error ? error.name : "UnknownError" });
    return apiProblem(500, "The comment could not be saved — try again shortly.");
  }
}
