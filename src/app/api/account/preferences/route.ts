import { z } from "zod";
import { db } from "@/lib/db";
import { requireAccount } from "@/lib/relay-auth";
import { apiProblem, apiSuccess } from "@/lib/api-response";
import { BodyLimitError, readLimitedText } from "@/lib/server-request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const defaults = {
  notifyOnResolution: true,
  notifyOnComment: true,
  language: "en",
  timezone: "UTC",
};

const prefsSchema = z.object({
  notifyOnResolution: z.boolean().optional(),
  notifyOnComment: z.boolean().optional(),
  language: z.enum(["en", "fr", "sw", "ar"]).optional(),
  timezone: z.string().trim().min(1).max(64).optional(),
}).strict();

export async function GET(request: Request) {
  const gate = await requireAccount(request);
  if (!gate.ok) return gate.response;
  const member = await db.member.findUnique({
    where: { id: gate.account.id },
    select: { notifyOnResolution: true, notifyOnComment: true, language: true, timezone: true },
  });
  return apiSuccess({ preferences: member ?? { ...defaults, syntheticDemo: !member } });
}

export async function PATCH(request: Request) {
  const gate = await requireAccount(request, { sameOrigin: true });
  if (!gate.ok) return gate.response;
  const contentType = request.headers.get("content-type")?.split(";")[0]?.trim();
  if (contentType !== "application/json") return apiProblem(415, "Expected application/json.");
  let raw: unknown;
  try {
    raw = JSON.parse(await readLimitedText(request, 4_096));
  } catch (error) {
    if (error instanceof BodyLimitError) return apiProblem(413, error.message);
    return apiProblem(400, "Malformed JSON request.");
  }
  const parsed = prefsSchema.safeParse(raw);
  if (!parsed.success) return apiProblem(422, parsed.error.issues[0]?.message ?? "Invalid preferences.");
  if (Object.keys(parsed.data).length === 0) return apiProblem(422, "Provide at least one preference to update.");

  const member = await db.member.findUnique({ where: { id: gate.account.id }, select: { id: true } });
  if (!member) return apiProblem(403, "Preferences for synthetic demo identities are managed by the operator.");
  const updated = await db.member.update({
    where: { id: member.id },
    data: parsed.data,
    select: { notifyOnResolution: true, notifyOnComment: true, language: true, timezone: true },
  });
  return apiSuccess({ preferences: updated });
}
