import { z } from "zod";
import { db } from "@/lib/db";
import { can } from "@/lib/account-catalog";
import { requireAccount } from "@/lib/relay-auth";
import { runIntakeAgent } from "@/lib/agent-pipeline";
import { deterministicClarifyingQuestions, textSimilarity } from "@/lib/relay-intel";
import { apiProblem, apiSuccess } from "@/lib/api-response";
import { consumeRateLimit } from "@/lib/server-rate-limit";
import { BodyLimitError, readLimitedText } from "@/lib/server-request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const previewSchema = z.object({
  title: z.string().trim().min(6).max(120),
  category: z.string().trim().min(2).max(80),
  location: z.string().trim().max(160).optional().default(""),
  channel: z.string().trim().min(2).max(80),
  description: z.string().trim().max(4000).optional().default(""),
  privacyProtected: z.boolean().default(true),
}).strict();

/** Dry-run intake analysis — runs the deterministic agent without writing a case. */
export async function POST(request: Request) {
  const gate = await requireAccount(request, { sameOrigin: true });
  if (!gate.ok) return gate.response;
  if (!can(gate.account.role, "intake.submit")) return apiProblem(403, "Your role does not include signal intake.");
  if (!await consumeRateLimit(`cases:preview:${gate.account.id}`, 60, 60_000)) {
    return apiProblem(429, "Too many previews — try again shortly.");
  }
  const contentType = request.headers.get("content-type")?.split(";")[0]?.trim();
  if (contentType !== "application/json") return apiProblem(415, "Expected application/json.");
  let raw: unknown;
  try {
    raw = JSON.parse(await readLimitedText(request, 32_768));
  } catch (error) {
    if (error instanceof BodyLimitError) return apiProblem(413, error.message);
    return apiProblem(400, "Malformed JSON request.");
  }
  const parsed = previewSchema.safeParse(raw);
  if (!parsed.success) return apiProblem(422, parsed.error.issues[0]?.message ?? "Check the signal details.");
  try {
    const agent = runIntakeAgent(parsed.data);
    const recent = await db.case.findMany({
      where: { ownerId: gate.account.id, category: agent.category },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { ref: true, title: true, checksum: true },
    });
    const duplicateMatches = recent
      .map((candidate) => ({
        ref: candidate.ref,
        title: candidate.title,
        similarity: candidate.checksum === agent.checksum
          ? 1
          : textSimilarity(`${agent.title} ${agent.description}`, candidate.title),
      }))
      .filter((entry) => entry.similarity >= 0.3)
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, 3);
    return apiSuccess({
      preview: {
        title: agent.title,
        category: agent.category,
        location: agent.location,
        channel: agent.channel,
        description: agent.description,
        checksum: agent.checksum,
        riskScore: agent.riskScore,
        priority: agent.priority,
        reasons: agent.reasons,
        riskBreakdown: agent.riskBreakdown,
        script: agent.script,
        language: agent.language,
        sentiment: agent.sentiment,
        suggestedCategory: agent.suggestedCategory,
        redactionBreakdown: agent.redactionBreakdown,
        normalizedChanges: agent.normalizedChanges,
        duplicateMatches,
        clarificationQuestions: deterministicClarifyingQuestions({
          location: agent.location,
          description: agent.description,
          category: agent.category,
        }),
      },
    });
  } catch (error) {
    console.error("[api/cases/preview] POST failed", { code: error instanceof Error ? error.name : "UnknownError" });
    return apiProblem(500, "The preview could not be generated — try again shortly.");
  }
}
