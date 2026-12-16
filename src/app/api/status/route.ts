import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public status endpoint — booleans and aggregates only, never secrets. */
export async function GET() {
  let database = "ok";
  try {
    await db.$queryRaw`SELECT 1`;
  } catch {
    database = "unavailable";
  }
  const emailConfigured = Boolean(process.env.RESEND_API_KEY);
  const llmConfigured = Boolean(process.env.LLM_PROVIDER && process.env.LLM_PROVIDER !== "none");
  const geocodingEnabled = process.env.TAVYRA_GEOCODE_ENABLED === "true";
  const response = Response.json(
    {
      service: "tavyra",
      version: "1.1.0",
      status: database === "ok" ? "ok" : "degraded",
      database,
      timestamp: new Date().toISOString(),
      features: {
        email: emailConfigured,
        llmAssist: llmConfigured,
        geocoding: geocodingEnabled,
        chainAnchoring: process.env.CHAIN_ANCHOR_ENABLED === "true",
        rateLimitStore: process.env.TAVYRA_RATE_LIMIT_STORE ?? "memory",
        demoOperatorLogin: process.env.NEXT_PUBLIC_DEMO_OPERATOR_ENABLED === "true",
      },
      uptimeMonitor: "https://tavyra-uptime.otemaach.workers.dev/check",
      docs: "/api/openapi",
      privacy: "/privacy",
      security: "/.well-known/security.txt",
    },
    {
      status: database === "ok" ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
  return response;
}
