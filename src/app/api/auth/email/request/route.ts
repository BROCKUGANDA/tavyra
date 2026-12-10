import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { sendAuthEmail } from "@/lib/auth-email";
import { isSameOrigin, requestIp } from "@/lib/server-auth";
import { consumeRateLimit } from "@/lib/server-rate-limit";
import { BodyLimitError, readLimitedText } from "@/lib/server-request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestSchema = z.object({
  action: z.enum(["verify", "recover"]),
  email: z.string().trim().toLowerCase().email().max(160),
}).strict();

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-origin email requests are not allowed." }, { status: 403 });
  if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") {
    return NextResponse.json({ error: "Expected application/json." }, { status: 415 });
  }
  if (!consumeRateLimit(`email-request:${requestIp(request)}`, 5, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many email requests — wait 15 minutes and try again." }, { status: 429 });
  }

  let raw: unknown;
  try {
    const text = await readLimitedText(request, 4096);
    raw = JSON.parse(text) as unknown;
  } catch (error) {
    if (error instanceof BodyLimitError) return NextResponse.json({ error: error.message }, { status: 413 });
    return NextResponse.json({ error: "Malformed request." }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address." }, { status: 422 });

  const member = await db.member.findUnique({ where: { email: parsed.data.email } });
  if (member) {
    if (!consumeRateLimit(`email-address:${member.id}`, 3, 15 * 60 * 1000)) {
      return NextResponse.json({ error: "Too many email requests — wait 15 minutes and try again." }, { status: 429 });
    }
    try {
      await sendAuthEmail(member, parsed.data.action);
    } catch (error) {
      console.error("[api/auth/email] send failed", { code: error instanceof Error ? error.name : "UnknownError" });
      return NextResponse.json({ error: "The email could not be sent — try again shortly." }, { status: 503 });
    }
  }

  return NextResponse.json({ message: "If that account exists, a secure link is on its way." }, { status: 202 });
}
