import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { TavyraErrorCode } from "@tavyra/patterns/errors";

/**
 * TAVYRA standard API contracts (PRD §10).
 *
 * Success: the route's existing payload fields (kept for client compatibility)
 * plus `meta: { request_id, trace_id, schema_version }`.
 * Failure: the same fields routes already return today (`{ error }`) plus an
 * RFC-9457-style `problem` object with a stable application code. Clients keep
 * working unchanged; new code should read `problem`.
 *
 * Codes reuse the design-system error catalogue (`src/ds/errors.tsx`) so the
 * API and the UI speak one language. HTTP 401/403/404/409/413/415/422/429/5xx
 * map onto the catalogue in `codeForStatus` unless the caller passes a code.
 */

export const API_SCHEMA_VERSION = "1.0";

export interface ApiMeta {
  request_id: string;
  trace_id: string;
  schema_version: string;
}

export interface ApiProblem {
  type: string;
  title: string;
  status: number;
  detail: string;
  code: TavyraErrorCode;
  request_id: string;
  retryable: boolean;
}

const RETRYABLE_STATUSES = new Set([408, 425, 429, 500, 502, 503, 504]);

export function codeForStatus(status: number, explicit?: TavyraErrorCode): TavyraErrorCode {
  if (explicit) return explicit;
  switch (status) {
    case 401:
      return "AUTHENTICATION_EXPIRED";
    case 403:
      return "PERMISSION_DENIED";
    case 400:
    case 404:
    case 409:
    case 413:
    case 415:
    case 422:
      return "DATA_VALIDATION_FAILED";
    case 429:
      return "CONNECTION_UNAVAILABLE";
    case 502:
    case 503:
    case 504:
      return "EXTERNAL_PROVIDER_UNAVAILABLE";
    default:
      return "UNEXPECTED_ERROR";
  }
}

export function newRequestContext(): { requestId: string; traceId: string } {
  return { requestId: randomUUID(), traceId: randomUUID() };
}

export function apiSuccess<T extends Record<string, unknown>>(
  payload: T,
  status = 200,
  headers: Record<string, string> = {},
  ctx: { requestId: string; traceId: string } = newRequestContext(),
): NextResponse {
  const meta: ApiMeta = {
    request_id: ctx.requestId,
    trace_id: ctx.traceId,
    schema_version: API_SCHEMA_VERSION,
  };
  return NextResponse.json(
    { ...payload, meta },
    { status, headers: { "Cache-Control": "private, no-store", ...headers } },
  );
}

export function apiProblem(
  status: number,
  detail: string,
  opts: {
    code?: TavyraErrorCode;
    title?: string;
    retryable?: boolean;
    headers?: Record<string, string>;
    ctx?: { requestId: string; traceId: string };
  } = {},
): NextResponse {
  const ctx = opts.ctx ?? newRequestContext();
  const code = codeForStatus(status, opts.code);
  const problem: ApiProblem = {
    type: `https://tavyra.aiazimara.com/errors/${code.toLowerCase().replaceAll("_", "-")}`,
    title: opts.title ?? code.replaceAll("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase()),
    status,
    detail,
    code,
    request_id: ctx.requestId,
    retryable: opts.retryable ?? RETRYABLE_STATUSES.has(status),
  };
  return NextResponse.json(
    { error: detail, problem, meta: { request_id: ctx.requestId, trace_id: ctx.traceId, schema_version: API_SCHEMA_VERSION } satisfies ApiMeta },
    { status, headers: { "Cache-Control": "private, no-store", ...(opts.headers ?? {}) } },
  );
}
