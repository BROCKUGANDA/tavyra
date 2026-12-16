import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { can } from "@/lib/account-catalog";
import { requireAccount } from "@/lib/relay-auth";
import { appendCaseEventTx } from "@/lib/case-mutations";
import { apiProblem, apiSuccess } from "@/lib/api-response";
import { evaluatePolicy } from "@/lib/policy-engine";
import { consumeRateLimit } from "@/lib/server-rate-limit";
import { BodyLimitError, readLimitedText } from "@/lib/server-request";
import { sanitizeTags } from "@/lib/relay-intel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bulkSchema = z.object({
  action: z.enum(["assign", "priority", "tag", "archive", "restore"]),
  caseIds: z.array(z.string().trim().min(1).max(120)).min(1).max(50),
  assignedToId: z.string().trim().max(120).nullable().optional(),
  assignedTeam: z.string().trim().max(120).nullable().optional(),
  priority: z.enum(["routine", "elevated", "critical"]).optional(),
  tags: z.array(z.string().trim().max(32)).max(12).optional(),
  reason: z.string().trim().max(500).optional(),
}).strict();

export async function POST(request: Request) {
  const gate = await requireAccount(request, { sameOrigin: true });
  if (!gate.ok) return gate.response;
  if (!can(gate.account.role, "ops.view")) return apiProblem(403, "Bulk triage requires operations access.");
  if (!await consumeRateLimit(`cases:bulk:${gate.account.id}`, 20, 10 * 60_000)) {
    return apiProblem(429, "Bulk action limit reached — try again later.");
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
  const parsed = bulkSchema.safeParse(raw);
  if (!parsed.success) return apiProblem(422, parsed.error.issues[0]?.message ?? "Invalid bulk request.");
  const body = parsed.data;
  const policyAction = body.action === "priority" ? "case.priority.override"
    : body.action === "archive" || body.action === "restore" ? "case.archive"
    : "case.assign";
  const decision = evaluatePolicy(policyAction, gate.account.role);
  if (!decision.allowed) return apiProblem(403, decision.reason);
  if (decision.requiresApproval && !can(gate.account.role, "ops.approve")) {
    return apiProblem(403, "This bulk action requires approval permission.");
  }
  if (body.action === "priority" && !body.priority) return apiProblem(422, "priority is required for action priority.");
  if (body.action === "assign" && !body.assignedToId && !body.assignedTeam) return apiProblem(422, "Provide assignedToId or assignedTeam.");
  if (body.action === "tag" && !body.tags?.length) return apiProblem(422, "Provide at least one tag.");

  const uniqueIds = [...new Set(body.caseIds)];
  const existing = await db.case.findMany({ where: { id: { in: uniqueIds } }, select: { id: true, ref: true } });
  if (existing.length === 0) return apiProblem(404, "No matching cases found.");
  const foundIds = existing.map((item) => item.id);
  const noteSuffix = body.reason ? ` Reason: ${body.reason}` : "";
  const tags = sanitizeTags(body.tags ?? []);

  try {
    await db.$transaction(async (tx) => {
      for (const caseId of foundIds) {
        const changes: Prisma.CaseUpdateInput = {};
        let draft: { actor: string; action: string; tool: string; detail: string };
        if (body.action === "assign") {
          changes.assignedToId = body.assignedToId?.trim() || null;
          changes.assignedTeam = body.assignedTeam?.trim() || null;
          draft = { actor: gate.account.name, action: "Case assigned", tool: "case.bulk_assign", detail: `Bulk assigned to ${changes.assignedToId ?? `team ${body.assignedTeam}`}.${noteSuffix}` };
        } else if (body.action === "priority") {
          changes.priority = body.priority;
          changes.severityOverride = body.priority;
          draft = { actor: gate.account.name, action: "Priority overridden", tool: "case.bulk_priority", detail: `Bulk priority set to ${body.priority}.${noteSuffix}` };
        } else if (body.action === "archive") {
          changes.archivedAt = new Date();
          draft = { actor: gate.account.name, action: "Case archived", tool: "case.bulk_archive", detail: `Bulk archived; record retained.${noteSuffix}` };
        } else if (body.action === "restore") {
          changes.archivedAt = null;
          draft = { actor: gate.account.name, action: "Case restored", tool: "case.bulk_archive", detail: `Bulk restored to active queues.${noteSuffix}` };
        } else {
          for (const tag of tags) {
            await tx.caseTag.upsert({
              where: { caseId_tag: { caseId, tag } },
              create: { caseId, tag },
              update: {},
            });
          }
          draft = { actor: gate.account.name, action: "Tags updated", tool: "case.bulk_tag", detail: `Bulk tagged: ${tags.join(", ")}.${noteSuffix}` };
        }
        await appendCaseEventTx(tx, caseId, draft, changes);
      }
    });
    return apiSuccess({ updated: foundIds.length, caseIds: foundIds, skipped: uniqueIds.filter((id) => !foundIds.includes(id)) });
  } catch (error) {
    console.error("[api/cases/bulk] POST failed", { code: error instanceof Error ? error.name : "UnknownError" });
    return apiProblem(500, "The bulk action could not be completed — try again shortly.");
  }
}
