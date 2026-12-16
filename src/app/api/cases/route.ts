import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db, memberSessionVersion } from "@/lib/db";
import { can, findDemoAccount, type TavyraAccount } from "@/lib/account-catalog";
import { runIntakeAgent } from "@/lib/agent-pipeline";
import { isSameOrigin, readSessionChecked, requestIp } from "@/lib/server-auth";
import { chainEvents } from "@/lib/case-events";
import { consumeRateLimit } from "@/lib/server-rate-limit";
import { BodyLimitError, readLimitedText } from "@/lib/server-request";
import { apiProblem, apiSuccess } from "@/lib/api-response";
import { newWorkflowContext, startRun, recordStep, finishRun } from "@/lib/agents/run-recorder";
import { resolveLlmProvider, LlmUnavailableError } from "@/lib/agents/llm-provider";
import { isUsableAssist } from "@/lib/agents/contracts";
import { computeSlaDueAt, deterministicClarifyingQuestions, sanitizeTags, textSimilarity } from "@/lib/relay-intel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const REF_BASE = 413;
const MAX_BODY_BYTES = 32_768;

export interface CaseEventPayload {
  sequence: number | null;
  actor: string;
  action: string;
  detail?: string | null;
  tool?: string | null;
  previousHash?: string | null;
  hash: string | null;
  createdAt: string;
}

export interface CaseReceiptPayload {
  id: string;
  adapter: string;
  externalRef: string;
  status: string;
  detail: string;
  createdAt: string;
}

export interface CasePayload {
  id: string;
  ref: string;
  ownerId: string;
  title: string;
  category: string;
  location: string;
  channel: string;
  description?: string | null;
  privacyProtected: boolean;
  submissionKey?: string | null;
  checksum?: string | null;
  riskScore: number;
  duplicateOfRef?: string | null;
  assignedToId?: string | null;
  assignedTeam?: string | null;
  dueAt?: string | null;
  archivedAt?: string | null;
  escalatedAt?: string | null;
  reopenedCount?: number;
  severityOverride?: string | null;
  language?: string | null;
  sentiment?: string | null;
  suggestedCategory?: string | null;
  categoryConfidence?: number | null;
  duplicateScore?: number | null;
  resolutionOutcome?: string | null;
  resolutionEvidenceRef?: string | null;
  stage: string;
  status: string;
  priority: string;
  proposal: string | null;
  approvalStatus: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  executedAt: string | null;
  resolution: string | null;
  receipt: CaseReceiptPayload | null;
  createdAt: string;
  updatedAt: string;
  events: CaseEventPayload[];
  tags?: Array<{ id: string; tag: string; createdAt: string }>;
}

type CaseRecord = {
  id: string; ref: string; ownerId: string; title: string; category: string; location: string;
  channel: string; description: string | null; privacyProtected: boolean; submissionKey: string | null;
  checksum: string | null; riskScore: number; duplicateOfRef: string | null; stage: string;
  status: string; priority: string; proposal: string | null; approvalStatus: string | null;
  approvedBy: string | null; approvedAt: Date | null; executedAt: Date | null; resolution: string | null;
  assignedToId?: string | null; assignedTeam?: string | null; dueAt?: Date | null; archivedAt?: Date | null;
  escalatedAt?: Date | null; reopenedCount?: number; severityOverride?: string | null;
  language?: string | null; sentiment?: string | null; suggestedCategory?: string | null;
  categoryConfidence?: number | null; duplicateScore?: number | null;
  resolutionOutcome?: string | null; resolutionEvidenceRef?: string | null;
  receipt: { id: string; adapter: string; externalRef: string; status: string; detail: string; createdAt: Date } | null;
  createdAt: Date; updatedAt: Date;
  events: Array<{ id: string; sequence: number | null; actor: string; action: string; detail: string | null; tool: string | null; previousHash: string | null; hash: string | null; createdAt: Date }>;
  tags?: Array<{ id: string; tag: string; createdAt: Date }>;
};

function serialize(caseRecord: CaseRecord): CasePayload {
  return {
    ...caseRecord,
    description: caseRecord.description ?? null,
    dueAt: caseRecord.dueAt?.toISOString() ?? null,
    archivedAt: caseRecord.archivedAt?.toISOString() ?? null,
    escalatedAt: caseRecord.escalatedAt?.toISOString() ?? null,
    approvedAt: caseRecord.approvedAt?.toISOString() ?? null,
    executedAt: caseRecord.executedAt?.toISOString() ?? null,
    receipt: caseRecord.receipt ? { ...caseRecord.receipt, createdAt: caseRecord.receipt.createdAt.toISOString() } : null,
    createdAt: caseRecord.createdAt.toISOString(),
    updatedAt: caseRecord.updatedAt.toISOString(),
    events: caseRecord.events.map((event) => ({
      ...event,
      detail: event.detail ?? null,
      createdAt: event.createdAt.toISOString(),
    })),
    tags: caseRecord.tags?.map((tag) => ({ ...tag, createdAt: tag.createdAt.toISOString() })),
  };
}

/** Standard envelope (PRD §10): success payloads gain `meta`; errors gain an RFC-9457 `problem`. */
function respond(payload: Record<string, unknown>, status = 200, headers: Record<string, string> = {}) {
  if (status >= 400) {
    const detail = typeof payload.error === "string" ? payload.error : "The request could not be completed.";
    return apiProblem(status, detail, { headers });
  }
  return apiSuccess(payload, status, headers);
}

const caseInputSchema = z.object({
  title: z.string().trim().min(6).max(120),
  category: z.string().trim().min(2).max(80),
  location: z.string().trim().max(160).optional().default(""),
  channel: z.string().trim().min(2).max(80),
  description: z.string().trim().max(4000).optional().default(""),
  privacyProtected: z.boolean().default(true),
  tags: z.array(z.string().trim().max(32)).max(12).optional().default([]),
}).strict();


async function accountForSession(accountId: string, role: TavyraAccount["role"]): Promise<TavyraAccount | null> {
  const demo = findDemoAccount(accountId);
  if (demo?.role === role) return demo;
  const member = await db.member.findUnique({ where: { id: accountId } });
  if (!member) return null;
  return {
    id: member.id,
    name: member.name,
    role: "member",
    title: "Community contributor",
    org: member.org || "Independent contributor",
    email: member.email,
    glyph: member.glyph,
    focus: "Signal intake · case directory · Living Relay",
    registered: true,
    emailVerified: !!member.emailVerifiedAt,
  };
}

async function readCaseBody(request: Request): Promise<unknown> {
  if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") {
    throw new RequestError("Expected application/json.", 415);
  }
  const text = await readLimitedText(request, MAX_BODY_BYTES);
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new RequestError("Malformed request — expected a JSON submission.", 400);
  }
}

class RequestError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function GET(request: Request) {
  const session = await readSessionChecked(request, memberSessionVersion);
  if (!session) return respond({ error: "Sign in to open the case registry." }, 401);
  if (!can(session.role, "cases.view")) return respond({ error: "Your role does not include case access." }, 403);
  if (!await consumeRateLimit(`cases:read:${session.accountId}`, 120, 60 * 1000)) {
    return respond({ error: "Too many registry requests — try again shortly." }, 429);
  }

  try {
    const params = new URL(request.url).searchParams;
    const limit = Math.min(100, Math.max(1, Number(params.get("limit") ?? "100") || 100));
    const cursor = params.get("cursor") ?? undefined;
    const q = (params.get("q") ?? "").trim();
    const stage = params.get("stage")?.trim();
    const priority = params.get("priority")?.trim();
    const category = params.get("category")?.trim();
    const tag = params.get("tag")?.trim();
    const archived = params.get("archived");
    const assignedTo = params.get("assignedTo")?.trim();
    const sla = params.get("sla")?.trim();
    const sort = params.get("sort")?.trim();
    const order = params.get("order") === "asc" ? "asc" as const : "desc" as const;
    const where: Record<string, unknown> = { ownerId: session.accountId };
    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { ref: { contains: q, mode: "insensitive" } },
        { location: { contains: q, mode: "insensitive" } },
      ];
    }
    if (stage) where.stage = stage;
    if (priority) where.priority = priority;
    if (category) where.category = category;
    if (tag) where.tags = { some: { tag } };
    if (assignedTo) where.assignedToId = assignedTo;
    if (archived === "true") where.archivedAt = { not: null };
    if (archived === "false") where.archivedAt = null;
    if (sla === "overdue") where.dueAt = { lt: new Date() };
    if (sla === "open") where.stage = { notIn: ["resolved"] };
    const orderBy = sort && ["createdAt", "updatedAt", "dueAt", "riskScore", "ref", "priority"].includes(sort)
      ? [{ [sort]: order }, { id: "desc" as const }]
      : [{ createdAt: "desc" as const }, { id: "desc" as const }];
    const rows = await db.case.findMany({
      where,
      orderBy,
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: { events: { orderBy: { createdAt: "desc" }, take: 8 }, receipt: true, tags: true },
    });
    const page = rows.slice(0, limit);
    const nextCursor = rows.length > limit ? page.at(-1)?.id ?? null : null;
    return respond({ cases: page.map(serialize), pagination: { limit, nextCursor } });
  } catch (error) {
    console.error("[api/cases] GET failed", { code: error instanceof Error ? error.name : "UnknownError" });
    return respond({ error: "The case registry is unavailable — try again shortly." }, 500);
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return respond({ error: "Cross-origin submissions are not allowed." }, 403);
  const session = await readSessionChecked(request, memberSessionVersion);
  if (!session) return respond({ error: "Sign in to file a signal." }, 401);
  if (!can(session.role, "intake.submit")) return respond({ error: "Your role does not include signal intake." }, 403);
  if (
    !await consumeRateLimit(`cases:write:${session.accountId}`, 20, 10 * 60 * 1000) ||
    !await consumeRateLimit(`cases:write-ip:${requestIp(request)}`, 60, 10 * 60 * 1000)
  ) {
    return respond({ error: "Submission limit reached — wait 10 minutes and try again." }, 429, { "Retry-After": "600" });
  }

  const idempotencyKey = request.headers.get("idempotency-key")?.trim() ?? "";
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(idempotencyKey)) {
    return respond({ error: "A valid idempotency key is required." }, 400);
  }

  let raw: unknown;
  try {
    raw = await readCaseBody(request);
  } catch (error) {
    if (error instanceof RequestError) return respond({ error: error.message }, error.status);
    if (error instanceof BodyLimitError) return respond({ error: error.message }, 413);
    return respond({ error: "The submission could not be read." }, 400);
  }

  const parsed = caseInputSchema.safeParse(raw);
  if (!parsed.success) {
    return respond({ error: parsed.error.issues[0]?.message ?? "Check the signal details and try again." }, 422);
  }

  try {
    const owner = await accountForSession(session.accountId, session.role);
    if (!owner) return respond({ error: "The signed-in account is no longer available." }, 401);
    if (session.role === "member" && !owner.emailVerified) {
      return respond({ error: "Verify your email before submitting a signal. Use the verification banner on your dashboard." }, 403);
    }

    const replay = await db.case.findFirst({
      where: { ownerId: session.accountId, submissionKey: idempotencyKey },
      include: { events: { orderBy: { createdAt: "desc" }, take: 8 }, receipt: true, tags: true },
    });
    if (replay) return respond({ case: serialize(replay) });

    // Phase 3: persisted agent run (SERA). Recording is best-effort — the
    // deterministic pipeline below stays authoritative and unchanged.
    const llm = resolveLlmProvider();
    const runCtx = newWorkflowContext("SERA", "tavyra-default");
    await startRun(runCtx, llm);
    await recordStep(runCtx, "INTAKE_RECEIVED", { status: "SUCCEEDED", summary: `Signal received via ${parsed.data.channel}` });

    const agent = runIntakeAgent({ ...parsed.data, privacyProtected: parsed.data.privacyProtected });
    await recordStep(runCtx, "NORMALIZATION", {
      status: "SUCCEEDED",
      summary: `${agent.normalizedChanges} field(s) normalized; ${agent.redactions} personal value(s) redacted`,
    });

    // Optional LLM clarification assist (only when a provider is configured):
    // drafts follow-up questions for missing fields. Abstention/failure falls
    // back silently to the deterministic path — never blocks intake.
    let clarificationQuestions: string[] = [];
    if (llm.configured) {
      try {
        const assist = await llm.interpret(
          "clarification",
          `${agent.title}\n${agent.description}\nLocation: ${agent.location}`,
          `Known fields — title, category (${agent.category}), channel (${agent.channel}); location ${agent.location === "Not specified" ? "missing" : "provided"}.`,
        );
        if (isUsableAssist(assist.assist)) {
          clarificationQuestions = assist.assist.questions ?? [];
          await recordStep(runCtx, "LANGUAGE_AND_CONTEXT", {
            status: "SUCCEEDED",
            summary: "LLM clarification questions drafted",
            confidence: assist.assist.confidence,
            llm: assist,
          });
        } else {
          await recordStep(runCtx, "LANGUAGE_AND_CONTEXT", {
            status: "SUCCEEDED",
            summary: "LLM assist abstained — deterministic path used",
            abstained: true,
            confidence: assist.assist.confidence,
            llm: assist,
          });
        }
      } catch (error) {
        await recordStep(runCtx, "LANGUAGE_AND_CONTEXT", {
          status: "FAILED",
          summary: "LLM assist unavailable — deterministic path used",
          errorDetail: error instanceof LlmUnavailableError ? error.message : "provider error",
        });
      }
    }
    const recent = await db.case.findMany({
      where: { ownerId: session.accountId, category: agent.category },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { ref: true, title: true, checksum: true },
    });
    const scored = recent
      .map((candidate) => ({
        candidate,
        score: candidate.checksum === agent.checksum || candidate.title.trim().toLowerCase() === agent.title.trim().toLowerCase()
          ? 1
          : textSimilarity(`${agent.title} ${agent.description}`, candidate.title),
      }))
      .sort((a, b) => b.score - a.score);
    const duplicate = scored.find((entry) => entry.score >= 0.6)?.candidate;
    const duplicateScore = scored[0]?.score ?? 0;

    // Optional GIS tool (off by default): when TAVYRA_GEOCODE_ENABLED=true the
    // agent resolves the report location via the host-allowlisted Nominatim
    // connector and records the result as a chained tool event. Any failure
    // (offline, upstream) degrades silently to the deterministic pipeline —
    // intake never blocks on a third party.
    let geocodeDetail: string | null = null;
    let geocode: { latitude: number; longitude: number } | null = null;
    if (process.env.TAVYRA_GEOCODE_ENABLED === "true" && agent.location && agent.location !== "Not specified") {
      try {
        const { NominatimGisConnector } = await import("@/lib/integrations/gis-nominatim");
        const gis = new NominatimGisConnector();
        const records = await gis.fetchResource("geocode", { q: agent.location, tenantId: "tavyra-default" });
        const first = records[0] as unknown as
          | { latitude: number; longitude: number; displayName: string; jurisdictionHint: string }
          | undefined;
        if (first && Number.isFinite(first.latitude) && Number.isFinite(first.longitude)) {
          const jurisdiction = first.jurisdictionHint ? `; jurisdiction ${first.jurisdictionHint}` : "";
          geocodeDetail = `“${agent.location}” → ${first.latitude.toFixed(4)}, ${first.longitude.toFixed(4)} (${first.displayName.slice(0, 160)})${jurisdiction}`.slice(0, 400);
          geocode = { latitude: first.latitude, longitude: first.longitude };
        }
      } catch {
        geocodeDetail = null;
        geocode = null;
      }
    }

    const created = await db.$transaction(async (tx) => {
      const caseId = randomUUID();
      await tx.member.upsert({
        where: { id: owner.id },
        create: { id: owner.id, name: owner.name, email: owner.email, org: owner.org || null, tenantId: "tavyra-default" },
        update: { name: owner.name, org: owner.org || null },
      });

      const claim = await tx.case.upsert({
        where: { ownerId_submissionKey: { ownerId: owner.id, submissionKey: idempotencyKey } },
        create: {
          id: caseId,
          ref: `TAV-PENDING-${caseId}`,
          tenantId: "tavyra-default",
          ownerId: owner.id,
          title: agent.title,
          category: agent.category,
          location: agent.location,
          latitude: geocode?.latitude ?? null,
          longitude: geocode?.longitude ?? null,
          channel: agent.channel,
          description: agent.description || null,
          privacyProtected: parsed.data.privacyProtected,
          submissionKey: idempotencyKey,
          checksum: agent.checksum,
          riskScore: agent.riskScore,
          duplicateOfRef: duplicate?.ref ?? null,
          duplicateScore,
          language: agent.language.code,
          sentiment: agent.sentiment.label,
          suggestedCategory: agent.suggestedCategory.category,
          categoryConfidence: agent.suggestedCategory.confidence,
          dueAt: computeSlaDueAt(new Date(), agent.category, agent.priority),
          stage: "evidence-review",
          status: "Evidence review",
          priority: agent.priority,
          eventCount: 0,
          tags: { create: sanitizeTags(parsed.data.tags).map((tag) => ({ tag })) },
        },
        update: {},
      });
      if (claim.id !== caseId) {
        return tx.case.findUniqueOrThrow({
          where: { id: claim.id },
          include: { events: { orderBy: { createdAt: "desc" }, take: 8 }, receipt: true, tags: true },
        });
      }

      const latestRef = await tx.case.findFirst({
        where: { id: { not: caseId }, ref: { startsWith: "TAV-2026-" } },
        orderBy: { ref: "desc" },
        select: { ref: true },
      });
      const latestValue = Number(latestRef?.ref.match(/^TAV-2026-(\d+)$/)?.[1] ?? 0);
      const nextValue = Math.max(REF_BASE + 1, latestValue + 1);
      const counter = await tx.counter.upsert({
        where: { id: "case-ref" },
        create: { id: "case-ref", value: nextValue },
        update: { value: { increment: 1 } },
        select: { value: true },
      });
      const drafts = [
        { actor: "SERA", action: "Signal received", tool: "intake.receive", detail: `SHA-256 ${agent.checksum}; channel ${agent.channel}; ${agent.script} script detected.` },
        { actor: "SERA", action: "Normalized and privacy-checked", tool: "report.normalize", detail: `${agent.normalizedChanges} field(s) normalized; ${agent.redactions} personal value(s) redacted.` },
        { actor: "ORIN", action: `Classified — ${agent.category}`, tool: "incident.classify", detail: `Priority ${agent.priority}; risk ${agent.riskScore}/100${agent.reasons.length ? `; signals: ${agent.reasons.join(", ")}` : "; no urgent keywords detected"}.` },
        { actor: "ORIN", action: "Language and sentiment assessed", tool: "intelligence.assess", detail: `Language ${agent.language.label} (${Math.round(agent.language.confidence * 100)}%); sentiment ${agent.sentiment.label}; suggested category ${agent.suggestedCategory.category} (${Math.round(agent.suggestedCategory.confidence * 100)}%).` },
        ...(geocodeDetail
          ? [{ actor: "VERA", action: "Location geocoded", tool: "gis.geocode", detail: geocodeDetail }]
          : []),
        { actor: "VERA", action: "Duplicate check completed", tool: "duplicate.search", detail: duplicate ? `Potential duplicate ${duplicate.ref}; queued for human evidence review.` : "No match in the latest 100 owner records; queued for human evidence review." },
      ];
      const eventCounter = await tx.counter.upsert({
        where: { id: "event-sequence" },
        create: { id: "event-sequence", value: drafts.length },
        update: { value: { increment: drafts.length } },
        select: { value: true },
      });
      const firstEventSequence = eventCounter.value - drafts.length + 1;
      const events = chainEvents(caseId, drafts, firstEventSequence);

      return tx.case.update({
        where: { id: caseId },
        data: {
          ref: `TAV-2026-${String(counter.value).padStart(4, "0")}`,
          eventCount: events.length,
          latestEventHash: events.at(-1)?.hash ?? null,
          events: { create: events.map(({ caseId: _caseId, ...event }) => event) },
        },
        include: { events: { orderBy: { createdAt: "desc" }, take: 8 }, receipt: true, tags: true },
      });
    });

    // Link the run to the created case and finish the SERA stages.
    runCtx.caseId = created.id;
    runCtx.caseRef = created.ref;
    await db.agentRun.update({ where: { id: runCtx.runId }, data: { caseId: created.id, caseRef: created.ref } }).catch(() => undefined);
    await recordStep(runCtx, "INCIDENT_CLASSIFICATION", {
      status: "SUCCEEDED",
      summary: `Priority ${agent.priority}; risk ${agent.riskScore}/100${agent.reasons.length ? `; signals: ${agent.reasons.join(", ")}` : ""}`,
    });
    await recordStep(runCtx, "EVIDENCE_ASSESSMENT", {
      status: "SUCCEEDED",
      summary: duplicate ? `Potential duplicate ${duplicate.ref} queued for human evidence review` : "No duplicate in latest 100 owner records",
    });
    await finishRun(runCtx, { status: "SUCCEEDED" });

    const deterministicQuestions = deterministicClarifyingQuestions({
      location: agent.location,
      description: agent.description,
      category: agent.category,
    });
    const allQuestions = [...new Set([...clarificationQuestions, ...deterministicQuestions])];
    return respond(
      allQuestions.length
        ? { case: serialize(created), clarificationQuestions: allQuestions, intelligence: {
            language: agent.language, sentiment: agent.sentiment, suggestedCategory: agent.suggestedCategory,
            riskBreakdown: agent.riskBreakdown, redactionBreakdown: agent.redactionBreakdown,
          } }
        : { case: serialize(created), intelligence: {
            language: agent.language, sentiment: agent.sentiment, suggestedCategory: agent.suggestedCategory,
            riskBreakdown: agent.riskBreakdown, redactionBreakdown: agent.redactionBreakdown,
          } },
      201,
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const replay = await db.case.findFirst({
        where: { ownerId: session.accountId, submissionKey: idempotencyKey },
        include: { events: { orderBy: { createdAt: "desc" }, take: 8 }, receipt: true, tags: true },
      });
      if (replay) return respond({ case: serialize(replay) });
      return respond({ error: "The reference could not be allocated — retry with the same submission key." }, 409);
    }
    console.error("[api/cases] POST failed", { code: error instanceof Error ? error.name : "UnknownError" });
    return respond({ error: "The relay could not file this case — try again shortly." }, 500);
  }
}
