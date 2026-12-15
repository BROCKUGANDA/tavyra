import { describe, expect, it } from "vitest";
import { API_SCHEMA_VERSION, apiProblem, apiSuccess, codeForStatus } from "@/lib/api-response";
import { clearRateLimits, consumeRateLimit, inMemoryRateLimiter } from "@/lib/server-rate-limit";

describe("standard API envelope (PRD §10)", () => {
  it("success keeps payload fields and adds meta with request/trace ids", async () => {
    const res = apiSuccess({ cases: [] }, 200);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      cases: unknown[];
      meta: { request_id: string; trace_id: string; schema_version: string };
    };
    expect(body.cases).toEqual([]);
    expect(body.meta.schema_version).toBe(API_SCHEMA_VERSION);
    expect(body.meta.request_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(body.meta.trace_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.headers.get("cache-control")).toContain("no-store");
  });

  it("problem keeps legacy {error} and adds RFC-9457 fields with a stable code", async () => {
    const res = apiProblem(403, "Your role does not include case access.");
    expect(res.status).toBe(403);
    const body = (await res.json()) as {
      error: string;
      problem: { code: string; status: number; retryable: boolean; type: string; request_id: string };
    };
    expect(body.error).toBe("Your role does not include case access.");
    expect(body.problem.code).toBe("PERMISSION_DENIED");
    expect(body.problem.status).toBe(403);
    expect(body.problem.retryable).toBe(false);
    expect(body.problem.type).toContain("permission-denied");
    expect(body.problem.request_id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("maps statuses onto the design-system error catalogue", () => {
    expect(codeForStatus(401)).toBe("AUTHENTICATION_EXPIRED");
    expect(codeForStatus(403)).toBe("PERMISSION_DENIED");
    expect(codeForStatus(422)).toBe("DATA_VALIDATION_FAILED");
    expect(codeForStatus(429)).toBe("CONNECTION_UNAVAILABLE");
    expect(codeForStatus(503)).toBe("EXTERNAL_PROVIDER_UNAVAILABLE");
    expect(codeForStatus(500)).toBe("UNEXPECTED_ERROR");
    expect(codeForStatus(500, "AGENT_EXECUTION_FAILED")).toBe("AGENT_EXECUTION_FAILED");
  });

  it("429 carries Retry-After through untouched", async () => {
    const res = apiProblem(429, "slow down", { headers: { "Retry-After": "600" } });
    expect(res.headers.get("retry-after")).toBe("600");
    const body = (await res.json()) as { problem: { retryable: boolean } };
    expect(body.problem.retryable).toBe(true);
  });
});

describe("rate limiter seam", () => {
  it("enforces limits identically through the public entry point", async () => {
    await clearRateLimits();
    expect(await consumeRateLimit("test:k", 2, 60_000)).toBe(true);
    expect(await consumeRateLimit("test:k", 2, 60_000)).toBe(true);
    expect(await consumeRateLimit("test:k", 2, 60_000)).toBe(false);
    expect(await consumeRateLimit("test:other", 2, 60_000)).toBe(true);
    await clearRateLimits();
  });

  it("rejects non-positive limits/windows", async () => {
    expect(await inMemoryRateLimiter.consume("test:z", 0, 1000)).toBe(false);
    expect(await inMemoryRateLimiter.consume("test:z", 1, 0)).toBe(false);
  });
});
