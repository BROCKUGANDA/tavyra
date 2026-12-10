import { z } from "zod";
import { db } from "@/lib/db";
import { serializeConnector, setConnectorSuspended, testConnector } from "@/lib/integrations/registry";
import { hydrateConnector } from "@/lib/integrations";
import { ok, readJsonBody, requirePermission } from "@/lib/integrations/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const gate = await requirePermission(request, "integrations.view");
  if (!gate.ok) return gate.response;
  const { id } = await context.params;
  const row = await db.integrationConnector.findUnique({
    where: { id },
    include: { credential: { select: { authType: true, expiresAt: true } }, receipts: { orderBy: { createdAt: "desc" }, take: 10 } },
  });
  if (!row || row.tenantId !== gate.guard.tenantId) return ok({ error: "Connector not found" }, 404);
  return ok({ connector: serializeConnector(row) });
}

const patchSchema = z.object({ suspended: z.boolean() });

/**
 * Mutations ride POST with ?action= — some edges filter PUT/PATCH/DELETE.
 * Actions: test | suspend | reactivate.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const gate = await requirePermission(request, "integrations.manage");
  if (!gate.ok) return gate.response;
  const { id } = await context.params;
  const url = new URL(request.url);
  const action = url.searchParams.get("action") ?? "";
  if (action === "test") {
    const row = await db.integrationConnector.findUnique({ where: { id } });
    if (!row || row.tenantId !== gate.guard.tenantId) return ok({ error: "Connector not found" }, 404);
    const { connector } = await hydrateConnector(id);
    const result = await testConnector(id, gate.guard.tenantId, connector, gate.guard.account.id);
    return ok(result);
  }
  if (action === "suspend" || action === "reactivate") {
    const connector = await setConnectorSuspended(id, gate.guard.tenantId, action === "suspend", gate.guard.account.id);
    return ok({ connector });
  }
  if (action === "") {
    const body = patchSchema.safeParse(await readJsonBody(request).catch(() => ({})));
    if (body.success) {
      const connector = await setConnectorSuspended(id, gate.guard.tenantId, body.data.suspended, gate.guard.account.id);
      return ok({ connector });
    }
  }
  return ok({ error: "Unknown action" }, 400);
}
