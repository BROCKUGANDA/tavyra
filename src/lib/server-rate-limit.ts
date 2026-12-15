import { db } from "@/lib/db";

/**
 * Rate limiting (F5 closure).
 *
 * Two implementations behind one async seam:
 *  - `inMemoryRateLimiter` (default): per-process fixed windows. Correct for
 *    the single-node deployment; limits are per-instance.
 *  - `dbRateLimiter`: shared Postgres buckets (`RateLimitBucket`), atomic
 *    upsert per key — limits hold across instances. Selected with
 *    TAVYRA_RATE_LIMIT_STORE=db.
 *
 * Failure mode: if the DB limiter errors (DB unreachable), it falls back to
 * the in-memory limiter for that call and logs the error *name* only.
 * Rationale: rate limiting is a protective control, not a correctness
 * boundary — failing closed would turn a DB blip into a total outage.
 * Auth-critical surfaces additionally layer their own tighter limits.
 *
 * `consumeRateLimit` is the single entry point every route uses.
 */

export interface RateLimiter {
  consume(key: string, limit: number, windowMs: number): Promise<boolean>;
  clear(): Promise<void>;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateBucket>();
const MAX_BUCKETS = 5_000;

function consumeInMemory(key: string, limit: number, windowMs: number): boolean {
  if (limit <= 0 || windowMs <= 0) return false;
  const now = Date.now();
  if (buckets.size >= MAX_BUCKETS && !buckets.has(key)) {
    for (const [bucketKey, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(bucketKey);
    }
    while (buckets.size >= MAX_BUCKETS) {
      const oldest = buckets.keys().next().value;
      if (oldest === undefined) break;
      buckets.delete(oldest);
    }
  }

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= limit) return false;
  bucket.count += 1;
  buckets.delete(key);
  buckets.set(key, bucket);
  return true;
}

export const inMemoryRateLimiter: RateLimiter = {
  async consume(key: string, limit: number, windowMs: number): Promise<boolean> {
    return consumeInMemory(key, limit, windowMs);
  },
  async clear(): Promise<void> {
    buckets.clear();
  },
};

export const dbRateLimiter: RateLimiter = {
  async consume(key: string, limit: number, windowMs: number): Promise<boolean> {
    if (limit <= 0 || windowMs <= 0) return false;
    try {
      const now = new Date();
      // Atomic fixed-window upsert: reset expired windows in the same
      // statement that increments, so concurrent instances cannot overshoot.
      const rows = await db.$queryRaw<Array<{ count: number }>>`
        INSERT INTO "RateLimitBucket" ("key", "count", "resetAt", "updatedAt")
        VALUES (${key}, 1, ${new Date(now.getTime() + windowMs)}, ${now})
        ON CONFLICT ("key") DO UPDATE SET
          "count" = CASE WHEN "RateLimitBucket"."resetAt" <= ${now} THEN 1 ELSE "RateLimitBucket"."count" + 1 END,
          "resetAt" = CASE WHEN "RateLimitBucket"."resetAt" <= ${now} THEN ${new Date(now.getTime() + windowMs)} ELSE "RateLimitBucket"."resetAt" END,
          "updatedAt" = ${now}
        RETURNING "count"
      `;
      return (rows[0]?.count ?? limit + 1) <= limit;
    } catch (error) {
      console.error("[rate-limit] db limiter failed, falling back to memory", {
        code: error instanceof Error ? error.name : "UnknownError",
      });
      return consumeInMemory(key, limit, windowMs);
    }
  },
  async clear(): Promise<void> {
    await db.rateLimitBucket.deleteMany().catch(() => undefined);
    buckets.clear();
  },
};

/** Env-selected active limiter (evaluated per call so tests can flip it). */
export function resolveActiveRateLimiter(): RateLimiter {
  return process.env.TAVYRA_RATE_LIMIT_STORE === "db" ? dbRateLimiter : inMemoryRateLimiter;
}

/** The limiter every route talks to. */
export let activeRateLimiter: RateLimiter = inMemoryRateLimiter;

export function setActiveRateLimiter(limiter: RateLimiter): void {
  activeRateLimiter = limiter;
}

export async function consumeRateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  const limiter = process.env.TAVYRA_RATE_LIMIT_STORE === "db" ? dbRateLimiter : activeRateLimiter;
  return limiter.consume(key, limit, windowMs);
}

export async function clearRateLimits(): Promise<void> {
  await activeRateLimiter.clear();
}
