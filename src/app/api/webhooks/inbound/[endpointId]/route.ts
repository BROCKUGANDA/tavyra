import { handleInboundWebhook } from "@/lib/integrations/webhooks";
import { BodyLimitError, readLimitedText } from "@/lib/server-request";
import { requestIp } from "@/lib/server-auth";
import { consumeRateLimit } from "@/lib/server-rate-limit";
import { db } from "@/lib/db";
import { NextResponse } from "next/server";
import { apiProblem } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Public inbound webhook receiver. Authentication is the per-endpoint HMAC
 * secret carried in x-tavyra-signature — the endpoint id in the path is an
 * identifier, never a credential. Tenant resolves from the endpoint row.
 */
export async function POST(request: Request, context: { params: Promise<{ endpointId: string }> }) {
  const { endpointId } = await context.params;
  const retryHeaders = { "Cache-Control": "private, no-store", "Retry-After": "60" };
  if (!await consumeRateLimit(`webhook:ip:${requestIp(request)}`, 300, 60 * 1000)) {
    return NextResponse.json({ status: "rejected", reason: "Request limit exceeded" }, { status: 429, headers: retryHeaders });
  }
  const endpoint = await db.webhookEndpoint.findUnique({ where: { id: endpointId }, select: { id: true, active: true } });
  if (!endpoint || !endpoint.active) {
    return NextResponse.json({ status: "rejected", reason: "Unknown or suspended endpoint" }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  }
  if (!await consumeRateLimit(`webhook:endpoint:${endpoint.id}`, 1200, 60 * 1000)) {
    return NextResponse.json({ status: "rejected", reason: "Endpoint request limit exceeded" }, { status: 429, headers: retryHeaders });
  }
  const signature = request.headers.get("x-tavyra-signature");
  const timestamp = request.headers.get("x-tavyra-timestamp");
  const providedSecret = request.headers.get("x-tavyra-secret") ?? "";
  let rawBody: string;
  try {
    // Cap the public, unauthenticated body before signature verification
    // so oversized payloads cannot exhaust memory while buffering.
    rawBody = await readLimitedText(request, 256_000);
  } catch (error) {
    if (error instanceof BodyLimitError) {
      return NextResponse.json(
        { status: "rejected", reason: "Request body too large" },
        { status: 413, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    throw error;
  }
  const result = await handleInboundWebhook(endpointId, rawBody, signature, timestamp, providedSecret);
  const status = result.status === "verified" ? 202 : result.status === "duplicate" ? 200 : 401;
  return NextResponse.json(result, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET() {
  // Envelope problem + the usage hint integrators relied on.
  const res = apiProblem(404, "Endpoint id required");
  const body = (await res.clone().json().catch(() => ({}))) as Record<string, unknown>;
  return NextResponse.json({ ...body, usage: "POST /api/webhooks/inbound/[endpointId]" }, { status: 404, headers: { "Cache-Control": "private, no-store" } });
}
