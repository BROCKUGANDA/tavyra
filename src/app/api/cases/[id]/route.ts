import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { can } from "@/lib/account-catalog";
import { requireAccount } from "@/lib/relay-auth";
import { appendCaseEventTx, caseDetailInclude } from "@/lib/case-mutations";
import { apiProblem, apiSuccess } from "@/lib/api-response";
import { consumeRateLimit } from "@/lib/server-rate-limit";
import { evaluatePolicy } from "@/lib/policy-engine";
import { computeSlaState, sanitizeTags } from "@/lib/relay-intel";
import { readLimitedText, BodyLimitError } from "@/lib/server-request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

function verifyChecksum(caseRecord: {
  title: string; category: string; location: string; channel: string; description: string | null; checksum: string | null;
}): boolean | null {
  if (!caseRecord.checksum) return null;
  const expected = createHash("sha256").update(JSON.stringify({
    title: caseRecord.title,
    category: caseRecord.category,
    location: caseRecord.location,
    channel: caseRecord.channel,
    description: caseRecord.description ?? "",
  })).digest("hex");
  return expected === caseRecord.checksum;
}

async function loadCase(id: string) {
  return db.case.findUnique({ where: { id }, include: caseDetailInclude });
}

export async function GET(request: Request, context: RouteContext) {
  const gate = await requireAccount(request);
  if (!gate.ok) return gate.response;
  const { account } = gate;
  if (!await consumeRateLimit(`case:detail:${account.id}`, 180, 60_000)) {
    return apiProblem(429, "Too many case requests — try again shortly.");
  }
  const { id } = await context.params;
  const caseRecord = await loadCase(id);
  if (!caseRecord) return apiProblem(404, "Case not found.");
  const staff = can(account.role, "ops.view");
  if (!staff && (caseRecord.ownerId !== account.id || !can(account.role, "cases.view"))) {
    return apiProblem(403, "You do not have access to this case.");
  }

  const comments = staff
    ? caseRecord.comments
    : caseRecord.comments.filter((comment) => comment.visibility !== "staff");
  const slack = computeSlaState({
    stage: caseRecord.stage,
    dueAt: caseRecord.dueAt,
    executedAt: caseRecord.executedAt,
    archivedAt: caseRecord.archivedAt,
  });

  return apiSuccess({
    case: {
      ...caseRecord,
      comments,
      checksumValid: verifyChecksum(caseRecord),
    },
    sla: slack,
    policyDecisions: staff
      ? ["case.assign", "case.priority.override", "case.set_due", "case.escalate", "case.reopen", "case.archive"]
          .map((action) => evaluatePolicy(action, account.role))
      : [],
  });
}

const patchSchema = z.object({
  action: z.enum(["assign", "escalate", "reopen", "archive", "restore", "set_due", "set_priority", "tags", "outcome"]).optional(),
  assignedToId: z.string().trim().max(120).nullable().optional(),
  assignedTeam: z.string().trim().max(120).nullable().optional(),
  priority: z.enum(["routine", "elevated", "critical"]).optional(),
  severityOverride: z.enum(["routine", "elevated", "critical"]).nullable().optional(),
  dueAt: z.string().datetime().nullable().optional(),
  tags: z.array(z.string().trim().max(32)).max(12).optional(),
  reason: z.string().trim().max(500).optional(),
  resolutionOutcome: z.string().trim().max(120).optional(),
  resolutionEvidenceRef: z.string().trim().max(240).optional(),
}).strict();

export async function PATCH(request: Request, context: RouteContext) {
  const gate = await requireAccount(request, { sameOrigin: true });
  if (!gate.ok) return gate.response;
  const { account } = gate;
  if (!can(account.role, "ops.view")) return apiProblem(403, "Your role does not include operations access.");
  if (!await consumeRateLimit(`case:patch:${account.id}`, 60, 60_000)) {
    return apiProblem(429, "Too many case actions — try again shortly.");
  }
  const contentType = request.headers.get("content-type")?.split(";")[0]?.trim();
  if (contentType !== "application/json") return apiProblem(415, "Expected application/json.");
  let raw: unknown;
  try {
    raw = JSON.parse(await readLimitedText(request, 16_384));
  } catch (error) {
    if (error instanceof BodyLimitError) return apiProblem(413, error.message);
    return apiProblem(400, "Malformed JSON request.");
  }
  const parsed = patchSchema.safeParse(raw);
  if (!parsed.success) return apiProblem(422, parsed.error.issues[0]?.message ?? "Invalid case update.");
  const body = parsed.data;
  const { id } = await context.params;

  const action = body.action ?? (
    body.tags ? "tags" : body.dueAt !== undefined ? "set_due" : body.priority ? "set_priority" :
    body.resolutionOutcome ? "outcome" : body.assignedToId !== undefined || body.assignedTeam !== undefined ? "assign" : "assign"
  );
  const policyAction = action === "assign" ? "case.assign"
    : action === "escalate" ? "case.escalate"
    : action === "reopen" ? "case.reopen"
    : action === "archive" || action === "restore" ? "case.archive"
    : action === "set_due" ? "case.set_due"
    : action === "set_priority" ? "case.priority.override"
    : action === "tags" ? "case.assign"
    : "case.assign";
  const decision = evaluatePolicy(policyAction, account.role);
  if (!decision.allowed) return apiProblem(403, decision.reason);
  if (decision.requiresApproval && !can(account.role, "ops.approve")) {
    return apiProblem(403, "This action requires consequential approval permission.");
  }
  if (["set_priority", "escalate"].includes(action) && !can(account.role, "ops.approve")) {
    return apiProblem(403, "Priority overrides require approval permission.");
  }
  if (action === "archive" && !can(account.role, "ops.approve")) return apiProblem(403, "Archiving requires approval permission.");

  try {
    const existing = await db.case.findUnique({ where: { id } });
    if (!existing) return apiProblem(404, "Case not found.");

    const updated = await db.$transaction(async (tx) => {
      const changes: Prisma.CaseUpdateInput = {};
      let draft: { actor: string; action: string; tool: string; detail?: string };
      const noteSuffix = body.reason ? ` Reason: ${body.reason}` : "";

      if (action === "assign") {
        const assignee = body.assignedToId?.trim() || null;
        const team = body.assignedTeam?.trim() || null;
        if (!assignee && !team) throw new Error("INVALID_ASSIGNMENT");
        changes.assignedToId = assignee;
        changes.assignedTeam = team;
        draft = { actor: account.name, action: "Case assigned", tool: "case.assign", detail: `Assigned to ${assignee ?? `team ${team}`}.${noteSuffix}` };
      } else if (action === "escalate") {
        const nextPriority = existing.priority === "routine" ? "elevated" : "critical";
        changes.priority = nextPriority;
        changes.severityOverride = nextPriority;
        changes.escalatedAt = new Date();
        changes.status = "Escalated";
        draft = { actor: account.name, action: "Case escalated", tool: "case.escalate", detail: `Priority raised from ${existing.priority} to ${nextPriority}.${noteSuffix}` };
      } else if (action === "reopen") {
        if (existing.stage !== "resolved") throw new Error("INVALID_TRANSITION");
        changes.stage = "evidence-review";
        changes.status = "Reopened";
        changes.archivedAt = null;
        changes.reopenedCount = { increment: 1 };
        changes.approvalStatus = null;
        changes.resolutionOutcome = null;
        draft = { actor: account.name, action: "Case reopened", tool: "case.reopen", detail: `Resolved case reopened for evidence review.${noteSuffix}` };
      } else if (action === "archive") {
        if (existing.archivedAt) throw new Error("ALREADY_ARCHIVED");
        changes.archivedAt = new Date();
        draft = { actor: account.name, action: "Case archived", tool: "case.archive", detail: `Archived from active queues; record retained.${noteSuffix}` };
      } else if (action === "restore") {
        if (!existing.archivedAt) throw new Error("NOT_ARCHIVED");
        changes.archivedAt = null;
        draft = { actor: account.name, action: "Case restored", tool: "case.archive", detail: `Restored to active queues.${noteSuffix}` };
      } else if (action === "set_due") {
        if (body.dueAt === undefined) throw new Error("INVALID_DUE_DATE");
        changes.dueAt = body.dueAt ? new Date(body.dueAt) : null;
        draft = { actor: account.name, action: "SLA due date updated", tool: "case.set_due", detail: body.dueAt ? `Due ${new Date(body.dueAt).toISOString()}.${noteSuffix}` : `SLA due date cleared.${noteSuffix}` };
      } else if (action === "set_priority") {
        if (!body.priority) throw new Error("INVALID_PRIORITY");
        changes.priority = body.priority;
        changes.severityOverride = body.severityOverride === undefined ? body.priority : body.severityOverride;
        draft = { actor: account.name, action: "Priority overridden", tool: "case.priority.override", detail: `Priority ${existing.priority} → ${body.priority}.${noteSuffix}` };
      } else if (action === "tags") {
        const tags = sanitizeTags(body.tags ?? []);
        changes.tags = { deleteMany: {}, create: tags.map((tag) => ({ tag })) };
        draft = { actor: account.name, action: "Tags updated", tool: "case.tags", detail: tags.length ? `Tags: ${tags.join(", ")}.${noteSuffix}` : `All tags removed.${noteSuffix}` };
      } else if (action === "outcome") {
        if (!body.resolutionOutcome) throw new Error("INVALID_OUTCOME");
        changes.resolutionOutcome = body.resolutionOutcome;
        if (body.resolutionEvidenceRef !== undefined) changes.resolutionEvidenceRef = body.resolutionEvidenceRef;
        draft = { actor: account.name, action: "Resolution outcome recorded", tool: "case.outcome", detail: `Outcome ${body.resolutionOutcome}${body.resolutionEvidenceRef ? `; evidence ${body.resolutionEvidenceRef}` : ""}.${noteSuffix}` };
      } else {
        throw new Error("INVALID_ACTION");
      }

      const result = await appendCaseEventTx(tx, id, draft, changes);
      return result.updated;
    });

    const refreshed = await loadCase(id);
    return apiSuccess({
      case: refreshed ?? updated,
      sla: refreshed ? computeSlaState({ stage: refreshed.stage, dueAt: refreshed.dueAt, executedAt: refreshed.executedAt, archivedAt: refreshed.archivedAt }) : null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "INVALID_TRANSITION") return apiProblem(409, "This action is not valid for the case's current stage.");
    if (message === "INVALID_ASSIGNMENT") return apiProblem(422, "Provide an assignee or a team.");
    if (message === "INVALID_DUE_DATE") return apiProblem(422, "Provide a valid due date.");
    if (message === "INVALID_PRIORITY") return apiProblem(422, "Provide a valid priority.");
    if (message === "INVALID_OUTCOME") return apiProblem(422, "Provide a resolution outcome.");
    if (message === "ALREADY_ARCHIVED" || message === "NOT_ARCHIVED") return apiProblem(409, message);
    console.error("[api/cases/:id] PATCH failed", { code: error instanceof Error ? error.name : "UnknownError" });
    return apiProblem(500, "The case update could not be completed — try again shortly.");
  }
}
