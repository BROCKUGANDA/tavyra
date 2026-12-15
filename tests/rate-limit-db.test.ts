import "./integrations/setup";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  dbRateLimiter,
  inMemoryRateLimiter,
  resolveActiveRateLimiter,
} from "@/lib/server-rate-limit";

/**
 * DB-backed rate limiter (F5 closure): shared Postgres buckets mean limits
 * hold across instances. The atomic upsert must not overshoot under
 * concurrent callers, and expired windows reset in the same statement.
 */

describe("dbRateLimiter", () => {
  beforeEach(async () => {
    await db.rateLimitBucket.deleteMany({ where: { key: { startsWith: "test-db:" } } });
  });
  afterAll(async () => {
    await db.rateLimitBucket.deleteMany({ where: { key: { startsWith: "test-db:" } } });
  });

  it("enforces the limit through shared DB state", async () => {
    expect(await dbRateLimiter.consume("test-db:a", 2, 60_000)).toBe(true);
    expect(await dbRateLimiter.consume("test-db:a", 2, 60_000)).toBe(true);
    expect(await dbRateLimiter.consume("test-db:a", 2, 60_000)).toBe(false);
    expect(await dbRateLimiter.consume("test-db:b", 2, 60_000)).toBe(true);
  });

  it("never overshoots under concurrent callers", async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, () => dbRateLimiter.consume("test-db:race", 3, 60_000)),
    );
    expect(results.filter(Boolean)).toHaveLength(3);
    const row = await db.rateLimitBucket.findUnique({ where: { key: "test-db:race" } });
    // Count may exceed the limit (rejected calls still increment in this
    // fixed-window design — same semantics as the in-memory limiter), but
    // admissions (true results) must equal the limit exactly.
    expect(row?.count).toBeGreaterThanOrEqual(3);
  });

  it("resets after the window expires", async () => {
    expect(await dbRateLimiter.consume("test-db:win", 1, 60)).toBe(true);
    expect(await dbRateLimiter.consume("test-db:win", 1, 60)).toBe(false);
    await new Promise((r) => setTimeout(r, 90));
    expect(await dbRateLimiter.consume("test-db:win", 1, 60)).toBe(true);
  });

  it("rejects non-positive limits/windows", async () => {
    expect(await dbRateLimiter.consume("test-db:z", 0, 1000)).toBe(false);
    expect(await dbRateLimiter.consume("test-db:z", 1, 0)).toBe(false);
  });

  it("env selection: db only when TAVYRA_RATE_LIMIT_STORE=db", () => {
    const prev = process.env.TAVYRA_RATE_LIMIT_STORE;
    try {
      delete process.env.TAVYRA_RATE_LIMIT_STORE;
      expect(resolveActiveRateLimiter()).toBe(inMemoryRateLimiter);
      process.env.TAVYRA_RATE_LIMIT_STORE = "db";
      expect(resolveActiveRateLimiter()).toBe(dbRateLimiter);
      process.env.TAVYRA_RATE_LIMIT_STORE = "memory";
      expect(resolveActiveRateLimiter()).toBe(inMemoryRateLimiter);
    } finally {
      if (prev === undefined) delete process.env.TAVYRA_RATE_LIMIT_STORE;
      else process.env.TAVYRA_RATE_LIMIT_STORE = prev;
    }
  });
});
