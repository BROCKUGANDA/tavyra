import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  DEMO_ACCOUNTS, ROLE_META, TOUR_ACCOUNT, findDemoAccount,
  type TavyraAccount,
} from "@/lib/account-catalog";
import {
  SESSION_TTL_SECONDS, TOUR_TTL_SECONDS, clearedSessionCookie, createSessionToken,
  deviceResumeCookie, isSameOrigin, readDeviceResumeSecret, readSession, requestIp, sessionCookie, type SignedSession,
} from "@/lib/server-auth";
import { consumeRateLimit } from "@/lib/server-rate-limit";
import { BodyLimitError, readLimitedText } from "@/lib/server-request";
import { sendAuthEmail } from "@/lib/auth-email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(160).refine(
    (email) => !email.endsWith("@tavyra.demo"),
    "Use your own email address, not a demo identity."
  ),
  org: z.string().trim().max(120).optional().default(""),
});

const sessionBodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("tour") }).strict(),
  z.object({ action: z.literal("demo"), accountId: z.string().min(1).max(80), accessCode: z.string().max(200).optional() }).strict(),
  z.object({ action: z.literal("signout") }).strict(),
  profileSchema.extend({ action: z.literal("signup") }).strict(),
  z.object({
    action: z.literal("resume"),
    accountId: z.string().min(1).max(80),
  }).strict(),
  z.object({
    action: z.literal("migrate"),
    accountId: z.string().min(1).max(80),
    legacyDeviceSecret: z.string().regex(/^[a-f0-9]{64}$/),
  }).strict(),
]);

function memberAccount(member: {
  id: string; name: string; email: string; org: string | null; glyph: string; emailVerifiedAt: Date | null;
}): TavyraAccount {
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

function hashDeviceSecret(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

function secretsMatch(provided: string, expected: string): boolean {
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  return providedBuffer.length === expectedBuffer.length && timingSafeEqual(providedBuffer, expectedBuffer);
}

function providerFor(account: TavyraAccount): string {
  if (account.id === TOUR_ACCOUNT.id) return "TAVYRA one-click demo tour (synthetic)";
  if (account.registered) return "TAVYRA device-bound contributor account";
  return "Demonstration identity provider (synthetic)";
}

function sessionPayload(session: SignedSession, account: TavyraAccount) {
  return {
    accountId: session.accountId,
    role: session.role,
    tier: session.tier,
    issuedAt: session.issuedAt,
    expiresAt: session.expiresAt,
    provider: providerFor(account),
  };
}

function issueSession(account: TavyraAccount, ttlSeconds: number, deviceSecret?: string) {
  const token = createSessionToken(account.id, account.role, ttlSeconds);
  const issuedAt = Date.now();
  const session: SignedSession = {
    accountId: account.id,
    role: account.role,
    tier: ROLE_META[account.role].tier,
    issuedAt,
    expiresAt: issuedAt + ttlSeconds * 1000,
  };
  const response = NextResponse.json({
    session: sessionPayload(session, account),
    user: account,
  }, {
    headers: {
      "Cache-Control": "private, no-store",
      "Set-Cookie": sessionCookie(token, ttlSeconds),
    },
  });
  if (deviceSecret) response.headers.append("Set-Cookie", deviceResumeCookie(deviceSecret));
  return response;
}

async function readBody(request: Request): Promise<unknown> {
  if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") {
    throw new RequestError("Expected application/json.", 415);
  }
  const text = await readLimitedText(request, 16_384);
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new RequestError("Malformed JSON request.", 400);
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
  const session = readSession(request);
  if (!session) {
    return NextResponse.json({ session: null, user: null }, { headers: { "Cache-Control": "private, no-store" } });
  }

  try {
    const demo = findDemoAccount(session.accountId);
    if (demo && demo.role === session.role) {
      return NextResponse.json({ session: sessionPayload(session, demo), user: demo }, { headers: { "Cache-Control": "private, no-store" } });
    }

    const member = await db.member.findUnique({ where: { id: session.accountId } });
    if (!member) {
      return NextResponse.json({ session: null, user: null }, {
        headers: { "Cache-Control": "private, no-store", "Set-Cookie": clearedSessionCookie() },
      });
    }
    const account = memberAccount(member);
    return NextResponse.json({ session: sessionPayload(session, account), user: account }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("[api/session] restore failed", { code: error instanceof Error ? error.name : "UnknownError" });
    return NextResponse.json({ error: "The account service is unavailable — try again shortly." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin account requests are not allowed." }, { status: 403 });
  }

  // Local development and the E2E suite sign in dozens of times (a demo
  // identity per visual route). Production keeps the strict limits.
  const devFactor = process.env.NODE_ENV === "production" ? 1 : 10;
  if (!consumeRateLimit(`session:ip:${requestIp(request)}`, 30 * devFactor, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many account attempts — wait 15 minutes and try again." }, { status: 429 });
  }
  let raw: unknown;
  try {
    raw = await readBody(request);
  } catch (error) {
    if (error instanceof RequestError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof BodyLimitError) return NextResponse.json({ error: error.message }, { status: 413 });
    return NextResponse.json({ error: "The account request could not be read." }, { status: 400 });
  }

  const parsed = sessionBodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the account details and try again." }, { status: 422 });
  }

  const body = parsed.data;
  const limit = body.action === "signup" || body.action === "resume" ? 10 : 60;
  if (!consumeRateLimit(`session:${body.action}:${requestIp(request)}`, limit * devFactor, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many account attempts — wait 15 minutes and try again." }, { status: 429 });
  }

  try {
    if (body.action === "signout") {
      return NextResponse.json({ session: null, user: null }, {
        headers: { "Cache-Control": "private, no-store", "Set-Cookie": clearedSessionCookie() },
      });
    }
    if (body.action === "tour") return issueSession(TOUR_ACCOUNT, TOUR_TTL_SECONDS);
    if (body.action === "demo") {
      const account = DEMO_ACCOUNTS.find((candidate) => candidate.id === body.accountId);
      if (!account) return NextResponse.json({ error: "Unknown demonstration identity." }, { status: 404 });
      if (process.env.NODE_ENV === "production" && account.role !== "viewer") {
        const expectedCode = process.env.DEMO_OPERATOR_SECRET;
        if (!expectedCode || expectedCode.length < 32 || !body.accessCode || !secretsMatch(body.accessCode, expectedCode)) {
          return NextResponse.json({ error: "A valid controlled demo operator code is required." }, { status: 403 });
        }
      }
      return issueSession(account, SESSION_TTL_SECONDS);
    }
    if (body.action === "signup") {
      const deviceSecret = randomBytes(32).toString("hex");
      const member = await db.member.create({
        data: {
          id: `acc-mbr-${randomUUID()}`,
          name: body.name,
          email: body.email,
          org: body.org || null,
          deviceTokenHash: hashDeviceSecret(deviceSecret),
        },
      });
      const account = memberAccount(member);
      try {
        await sendAuthEmail(member, "verify");
      } catch (error) {
        console.error("[api/session] verification email failed", { code: error instanceof Error ? error.name : "UnknownError" });
        return NextResponse.json({ error: "Your account was created, but the verification email could not be sent. Use account recovery to request a new link." }, { status: 503 });
      }
      return issueSession(account, SESSION_TTL_SECONDS, deviceSecret);
    }

    if (body.action === "migrate") {
      const member = await db.member.findUnique({ where: { id: body.accountId } });
      if (!member?.deviceTokenHash || !secretsMatch(hashDeviceSecret(body.legacyDeviceSecret), member.deviceTokenHash)) {
        return NextResponse.json({ error: "This legacy device credential is invalid or requires account recovery." }, { status: 401 });
      }
      return issueSession(memberAccount(member), SESSION_TTL_SECONDS, body.legacyDeviceSecret);
    }
    const deviceSecret = readDeviceResumeSecret(request);
    const member = await db.member.findUnique({ where: { id: body.accountId } });
    if (!deviceSecret || !member?.deviceTokenHash || !secretsMatch(hashDeviceSecret(deviceSecret), member.deviceTokenHash)) {
      return NextResponse.json({ error: "This device cannot resume that account." }, { status: 401 });
    }
    return issueSession(memberAccount(member), SESSION_TTL_SECONDS);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "An account with this email already exists on this device." }, { status: 409 });
    }
    console.error("[api/session] request failed", {
      action: body.action,
      code: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json({ error: "The account service is unavailable — try again shortly." }, { status: 500 });
  }
}
