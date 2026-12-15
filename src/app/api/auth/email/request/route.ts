import { z } from "zod";
import { db } from "@/lib/db";
import { sendAuthEmail } from "@/lib/auth-email";
import { isSameOrigin, requestIp } from "@/lib/server-auth";
import { consumeRateLimit } from "@/lib/server-rate-limit";
import { BodyLimitError, readLimitedText } from "@/lib/server-request";
import { apiProblem, apiSuccess } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestSchema = z.object({
  action: z.enum(["verify", "recover"]),
  email: z.string().trim().toLowerCase().email().max(160),
}).strict();

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return apiProblem(403, "Cross-origin email requests are not allowed.");
  if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") {
    return apiProblem(415, "Expected application/json.");
  }
  if (!await consumeRateLimit(`email-request:${requestIp(request)}`, 5, 15 * 60 * 1000)) {
    return apiProblem(429, "Too many email requests — wait 15 minutes and try again.");
  }

  let raw: unknown;
  try {
    const text = await readLimitedText(request, 4096);
    raw = JSON.parse(text) as unknown;
  } catch (error) {
    if (error instanceof BodyLimitError) return apiProblem(413, error.message);
    return apiProblem(400, "Malformed request.");
  }
  const parsed = requestSchema.safeParse(raw);
  if (!parsed.success) return apiProblem(422, "Enter a valid email address.");

  const member = await db.member.findUnique({ where: { email: parsed.data.email } });
  if (member) {
    if (!await consumeRateLimit(`email-address:${member.id}`, 3, 15 * 60 * 1000)) {
      return apiProblem(429, "Too many email requests — wait 15 minutes and try again.");
    }
    try {
      await sendAuthEmail(member, parsed.data.action);
    } catch (error) {
      console.error("[api/auth/email] send failed", { code: error instanceof Error ? error.name : "UnknownError" });
      return apiProblem(503, "The email could not be sent — try again shortly.");
    }
  }

  return apiSuccess({ message: "If that account exists, a secure link is on its way." }, 202);
}
