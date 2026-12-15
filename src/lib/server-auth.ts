import { createHmac, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { ROLE_META, type TavyraRole, type TavyraTier } from "./account-catalog";

export const SESSION_COOKIE = "tvy_session";
export const DEVICE_RESUME_COOKIE = "tvy_device_resume";
export const SESSION_TTL_SECONDS = 8 * 60 * 60;
export const TOUR_TTL_SECONDS = 20 * 60;

export interface SignedSession {
  accountId: string;
  role: TavyraRole;
  tier: TavyraTier;
  issuedAt: number;
  expiresAt: number;
  /** Revocation epoch (Member.sessionVersion). Tokens issued before a bump are dead. */
  sessionVersion: number;
}

interface SessionPayload {
  accountId: string;
  role: TavyraRole;
  tier: TavyraTier;
  issuedAt: number;
  expiresAt: number;
  /** Optional on the wire for pre-Phase-2 tokens; defaults to 1 when absent. */
  sv?: number;
}

function sessionSecret(): string {
  const configured = process.env.SESSION_SECRET;
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must contain at least 32 characters in production.");
  }
  return "tavyra-development-session-secret-change-me";
}

function signature(payload: string): string {
  return createHmac("sha256", sessionSecret()).update(payload).digest("base64url");
}

export function createSessionToken(
  accountId: string,
  role: TavyraRole,
  ttlSeconds: number,
  sessionVersion = 1,
): string {
  const issuedAt = Date.now();
  const payload: SessionPayload = {
    accountId,
    role,
    tier: ROLE_META[role].tier,
    issuedAt,
    expiresAt: issuedAt + ttlSeconds * 1000,
    sv: sessionVersion,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${encoded}.${signature(encoded)}`;
}

export function verifySessionToken(token: string | undefined | null): SignedSession | null {
  if (!token) return null;
  const [encoded, provided, extra] = token.split(".");
  if (!encoded || !provided || extra) return null;

  const expected = signature(encoded);
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  if (providedBuffer.length !== expectedBuffer.length || !timingSafeEqual(providedBuffer, expectedBuffer)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Partial<SessionPayload>;
    if (
      typeof payload.accountId !== "string" ||
      !payload.accountId ||
      typeof payload.role !== "string" ||
      !(payload.role in ROLE_META) ||
      typeof payload.tier !== "string" ||
      typeof payload.issuedAt !== "number" ||
      typeof payload.expiresAt !== "number" ||
      payload.expiresAt <= Date.now() ||
      ROLE_META[payload.role as TavyraRole].tier !== payload.tier ||
      (payload.sv !== undefined && (!Number.isInteger(payload.sv) || payload.sv < 1))
    ) {
      return null;
    }
    return { ...(payload as SessionPayload), sessionVersion: payload.sv ?? 1 } as SignedSession;
  } catch {
    return null;
  }
}

function requestCookies(request: Request): Map<string, string> {
  const cookies = new Map<string, string>();
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const separator = part.indexOf("=");
    if (separator < 1) continue;
    const name = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (name && value) {
      // A malformed % escape must not 500 every request on this origin —
      // fall back to the raw value, which simply fails verification.
      let decoded = value;
      try { decoded = decodeURIComponent(value); } catch { /* keep raw value */ }
      cookies.set(name, decoded);
    }
  }
  return cookies;
}

export function readSession(request: Request): SignedSession | null {
  return verifySessionToken(requestCookies(request).get(SESSION_COOKIE));
}

/**
 * DB-checked session read (Phase 2/8 F4 closure).
 *
 * `readSession` verifies the HMAC only. This variant additionally compares
 * the token's sessionVersion against Member.sessionVersion, so bumping the
 * column (sign-out-everywhere, compromise response) immediately invalidates
 * every outstanding token for that member. Demo/tour identities have no DB
 * row and always pass at version 1. The lookup is injected to keep this
 * module free of the Prisma import cycle (db.ts imports nothing from here,
 * but route modules benefit from a pure signature for tests).
 */
export async function readSessionChecked(
  request: Request,
  lookupSessionVersion: (accountId: string) => Promise<number | null>,
): Promise<SignedSession | null> {
  const session = readSession(request);
  if (!session) return null;
  const current = await lookupSessionVersion(session.accountId);
  if (current === null) return session; // demo/tour identity — no DB row
  return current === session.sessionVersion ? session : null;
}

export function readDeviceResumeSecret(request: Request): string | null {
  return requestCookies(request).get(DEVICE_RESUME_COOKIE) ?? null;
}

export function deviceResumeCookie(secret: string): string {
  return [
    `${DEVICE_RESUME_COOKIE}=${encodeURIComponent(secret)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=31536000",
    ...(process.env.NODE_ENV === "production" ? ["Secure"] : ""),
  ].join("; ");
}

export function sessionCookie(token: string, ttlSeconds = SESSION_TTL_SECONDS): string {
  return [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${ttlSeconds}`,
    ...(process.env.NODE_ENV === "production" ? ["Secure"] : []),
  ].join("; ");
}

export function clearedSessionCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
}

export function requestIp(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp && realIp.length <= 64 && isIP(realIp)) return realIp.toLowerCase();
  if (process.env.TRUST_FORWARDED_FOR !== "true") return "local";
  const forwarded = request.headers.get("x-forwarded-for")?.split(",").reverse()
    .map((value) => value.trim())
    .find((value) => value.length <= 64 && isIP(value));
  return forwarded?.toLowerCase() ?? "local";
}

export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return process.env.NODE_ENV !== "production";
  try {
    const requestOrigin = new URL(request.url).origin;
    const configured = process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL).origin : null;
    if (process.env.NODE_ENV === "production") return configured !== null && new URL(origin).origin === configured;
    return new URL(origin).origin === requestOrigin || (configured !== null && new URL(origin).origin === configured);
  } catch {
    return false;
  }
}
