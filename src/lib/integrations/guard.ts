import { NextResponse } from "next/server";
import type { ZodError } from "zod";
import { db, memberSessionVersion } from "@/lib/db";
import { can, findDemoAccount, type TavyraAccount, type TavyraPermission } from "@/lib/account-catalog";
import { isSameOrigin, readSessionChecked, requestIp } from "@/lib/server-auth";
import { BodyLimitError, readLimitedText } from "@/lib/server-request";
import { apiProblem, apiSuccess } from "@/lib/api-response";
import { tenantForAccount } from "./index";

/**
 * Shared request guard for Integration Fabric routes.
 * Staff-only: integrations.view for reads, integrations.manage for writes.
 *
 * `ok`/`deny` delegate to the standard envelope (PRD §10): payloads keep
 * their existing shape and gain `meta`; errors keep `{error}` and gain the
 * RFC-9457 `problem`. Every guard-protected route is covered by this one
 * change — no route files needed touching.
 */

export function deny(status = 403, error = "Forbidden") {
  return apiProblem(status, error);
}

export function ok<T extends Record<string, unknown>>(payload: T, status = 200) {
  // Legacy call sites return errors as ok({ error }, 4xx). Route those
  // through the problem contract so every error response is RFC-9457-shaped.
  // Status governs: a 200 payload like {valid:false, error} is a result,
  // not a request failure, and keeps its shape (plus `meta`).
  const errorText = typeof payload.error === "string" ? payload.error : null;
  if (status >= 400) {
    return apiProblem(status, errorText ?? "The request could not be completed.");
  }
  return apiSuccess(payload, status);
}


export async function staffAccount(request: Request): Promise<TavyraAccount | null> {
  if (!isSameOrigin(request)) return null;
  const session = await readSessionChecked(request, memberSessionVersion);
  if (!session) return null;
  const demo = findDemoAccount(session.accountId);
  if (demo && demo.role === session.role) return demo;
  const member = await db.member.findUnique({ where: { id: session.accountId } });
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
    emailVerified: Boolean(member.emailVerifiedAt),
  };
}

export interface GuardResult {
  account: TavyraAccount;
  tenantId: string;
  ip: string;
}

/**
 * Bounded JSON body reading + validation for staff routes.
 *
 * Every mutation route must read its body through here (or readJsonBody)
 * instead of request.json(): bodies are capped while streaming, malformed
 * JSON is a 400, oversized bodies a 413 and schema failures a 422 — never
 * an unhandled 500 from a thrown ZodError.
 */
export const DEFAULT_JSON_BODY_LIMIT = 32_768;

export async function readJsonBody(request: Request, maxBytes = DEFAULT_JSON_BODY_LIMIT): Promise<unknown> {
  const text = await readLimitedText(request, maxBytes);
  if (!text.trim()) return {};
  return JSON.parse(text) as unknown;
}

export interface JsonSchema<T> {
  safeParse: (value: unknown) =>
    | { success: true; data: T }
    | { success: false; error: ZodError };
}

export type ParsedJson<T> = { ok: true; data: T } | { ok: false; response: NextResponse };

export function parseUnknownBody<T>(schema: JsonSchema<T>, body: unknown, invalidStatus = 422): ParsedJson<T> {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, response: deny(invalidStatus, parsed.error.issues[0]?.message ?? "Invalid request body.") };
  }
  return { ok: true, data: parsed.data };
}

export async function parseJsonBody<T>(
  request: Request,
  schema: JsonSchema<T>,
  maxBytes = DEFAULT_JSON_BODY_LIMIT,
): Promise<ParsedJson<T>> {
  let raw: unknown;
  try {
    raw = await readJsonBody(request, maxBytes);
  } catch (error) {
    if (error instanceof BodyLimitError) return { ok: false, response: deny(413, error.message) };
    return { ok: false, response: deny(400, "Malformed JSON request body.") };
  }
  return parseUnknownBody(schema, raw);
}

/** Require a permission; returns null response on failure (send it). */
export async function requirePermission(
  request: Request,
  permission: TavyraPermission,
): Promise<{ ok: true; guard: GuardResult } | { ok: false; response: NextResponse }> {
  const account = await staffAccount(request);
  if (!account) return { ok: false, response: deny(401, "Authentication required") };
  if (!can(account.role, permission)) return { ok: false, response: deny(403, "Integration Fabric is staff-only") };
  return { ok: true, guard: { account, tenantId: tenantForAccount(account.org), ip: requestIp(request) } };
}
