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

const evidenceSchema = z.object({
  label: z.string().trim().min(2).max(160),
  kind: z.enum(["link", "photo", "document", "note"]).default("link"),
  url: z.string().trim().max(500).optional().nullable(),
  sha256: z.string().trim().regex(/^[a-f0-9]{64}$/i, "SHA-256 must be 64 hex characters").optional().nullable(),
  status: z.enum(["submitted", "verified", "rejected"]).optional(),
}).strict();

export async function GET(request: Request, context: RouteContext) {
  const gate = await requireAccount(request);
  if (!gate.ok) return gate.response;
  const staff = can(gate.account.role, "ops.view");
  const { id } = await context.params;
  const caseRecord = await db.case.findUnique({ where: { id }, select: { id: true, ownerId: true } });
  if (!caseRecord || (!staff && caseRecord.ownerId !== gate.account.id)) return apiProblem(404, "Case not found.");
  const evidence = await db.caseEvidence.findMany({ where: { caseId: id }, orderBy: { createdAt: "desc" }, take: 100 });
  return apiSuccess({ evidence });
}

export async function POST(request: Request, context: RouteContext) {
  const gate = await requireAccount(request, { sameOrigin: true });
  if (!gate.ok) return gate.response;
  const { account } = gate;
  const staff = can(account.role, "ops.view");
  if (!staff && !can(account.role, "cases.view")) return apiProblem(403, "Your role cannot add evidence.");
  if (!await consumeRateLimit(`case:evidence:${account.id}`, 40, 60_000)) {
    return apiProblem(429, "Too many evidence registrations — try again shortly.");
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
  const parsed = evidenceSchema.safeParse(raw);
  if (!parsed.success) return apiProblem(422, parsed.error.issues[0]?.message ?? "Invalid evidence details.");
  const { id } = await context.params;
  const caseRecord = await db.case.findUnique({ where: { id }, select: { id: true, ownerId: true } });
  if (!caseRecord || (!staff && caseRecord.ownerId !== account.id)) return apiProblem(404, "Case not found.");

  let url: string | null = null;
  if (parsed.data.url) {
    try {
      const parsedUrl = new URL(parsed.data.url);
      if (!["https:", "http:"].includes(parsedUrl.protocol)) throw new Error("protocol");
      url = parsedUrl.toString();
    } catch {
      return apiProblem(422, "Evidence URLs must be valid http(s) links.");
    }
  }
  if (parsed.data.kind === "link" && !url) return apiProblem(422, "Link evidence requires a URL.");

  try {
    const result = await db.$transaction(async (tx) => {
      const evidence = await tx.caseEvidence.create({
        data: {
          caseId: id,
          label: parsed.data.label,
          kind: parsed.data.kind,
          url,
          sha256: parsed.data.sha256?.toLowerCase() ?? null,
          status: staff ? parsed.data.status ?? "submitted" : "submitted",
          addedBy: account.id,
        },
      });
      const event = await appendCaseEventTx(tx, id, {
        actor: account.name,
        action: "Evidence registered",
        tool: "case.evidence",
        detail: `${parsed.data.kind} evidence "${parsed.data.label}" recorded (metadata only${url ? "; URL reference" : ""}).`,
      });
      return { evidence, updated: event.updated };
    });
    return apiSuccess({ evidence: result.evidence }, 201);
  } catch (error) {
    console.error("[api/cases/:id/evidence] POST failed", { code: error instanceof Error ? error.name : "UnknownError" });
    return apiProblem(500, "The evidence could not be saved — try again shortly.");
  }
}
