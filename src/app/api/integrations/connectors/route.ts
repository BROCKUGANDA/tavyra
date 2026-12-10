import { z } from "zod";
import { db } from "@/lib/db";
import { listConnectors, registerConnector } from "@/lib/integrations/registry";
import { ok, parseJsonBody, requirePermission } from "@/lib/integrations/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const registerBodySchema = z.object({
  connectorId: z.string().min(1).max(120),
  name: z.string().min(1).max(120),
  vendor: z.string().min(1).max(120),
  version: z.string().regex(/^\d+\.\d+\.\d+$/).default("1.0.0"),
  category: z.string().min(1).max(60),
  synthetic: z.boolean().default(false),
  config: z.record(z.string(), z.unknown()).default({}),
  capabilities: z.array(z.string().min(1)).default([]),
  scopes: z.array(z.string().min(1)).default([]),
});

export async function GET(request: Request) {
  const gate = await requirePermission(request, "integrations.view");
  if (!gate.ok) return gate.response;
  return ok({ connectors: await listConnectors(gate.guard.tenantId) });
}

export async function POST(request: Request) {
  const gate = await requirePermission(request, "integrations.manage");
  if (!gate.ok) return gate.response;
  const parsedBody = await parseJsonBody(request, registerBodySchema);
  if (!parsedBody.ok) return parsedBody.response;
  const body = parsedBody.data;
  const connector = await registerConnector({ ...body, tenantId: gate.guard.tenantId }, gate.guard.account.id);
  return ok({ connector }, 201);
}
