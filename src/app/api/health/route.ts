import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { chainEnv, publishingGates } from "@/lib/chain/config";
import { API_SCHEMA_VERSION, newRequestContext } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Keep in sync with "version" in package.json (autoversion bump).
const VERSION = "1.1.0";

/**
 * Liveness/readiness probe for load balancers and container orchestrators.
 * Public by design but reveals nothing sensitive: database reachability,
 * process uptime and whether chain publishing gates currently pass.
 * Returns 503 when the database is unreachable so readiness checks fail
 * closed instead of routing traffic to a broken instance.
 */
export async function GET() {
  let databaseOk = false;
  try {
    await Promise.race([
      db.$queryRaw`SELECT 1`,
      new Promise((_, reject) => setTimeout(() => reject(new Error("health check timeout")), 2_000)),
    ]);
    databaseOk = true;
  } catch {
    databaseOk = false;
  }

  let chainPublishingEnabled = false;
  try {
    chainPublishingEnabled = publishingGates(chainEnv()).ok;
  } catch {
    chainPublishingEnabled = false;
  }

  const ctx = newRequestContext();
  return NextResponse.json(
    {
      status: databaseOk ? "ok" : "degraded",
      version: VERSION,
      uptimeSeconds: Math.round(process.uptime()),
      database: databaseOk ? "ok" : "unreachable",
      chainPublishingEnabled,
      timestamp: new Date().toISOString(),
      // Envelope meta (additive — orchestrator consumers ignore unknown keys).
      meta: { request_id: ctx.requestId, trace_id: ctx.traceId, schema_version: API_SCHEMA_VERSION },
    },
    {
      status: databaseOk ? 200 : 503,
      headers: { "Cache-Control": "private, no-store" },
    },
  );
}
