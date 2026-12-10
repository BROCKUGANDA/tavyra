import { z } from "zod";
import { db } from "@/lib/db";
import { storeCredential, revokeCredential } from "@/lib/integrations/vault";
import { ok, parseJsonBody, requirePermission } from "@/lib/integrations/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const storeSchema = z.object({
  connectorRowId: z.string().min(1),
  authType: z.enum(["api-key", "bearer", "basic", "oauth2-client-credentials", "demo-code", "none"]),
  fields: z.record(z.string(), z.string()).refine((fields) => Object.keys(fields).length > 0, "At least one credential field is required"),
  expiresAt: z.string().datetime().optional(),
});

export async function POST(request: Request) {
  const gate = await requirePermission(request, "integrations.manage");
  if (!gate.ok) return gate.response;
  const parsedBody = await parseJsonBody(request, storeSchema);
  if (!parsedBody.ok) return parsedBody.response;
  const body = parsedBody.data;
  const row = await db.integrationConnector.findUnique({ where: { id: body.connectorRowId } });
  if (!row || row.tenantId !== gate.guard.tenantId) return ok({ error: "Connector not found" }, 404);
  await storeCredential(
    row.id,
    { authType: body.authType, fields: body.fields },
    body.expiresAt ? new Date(body.expiresAt) : undefined,
  );
  await db.integrationConnector.update({
    where: { id: row.id },
    data: { status: "AUTHENTICATION_REQUIRED" },
  });
  await db.integrationAudit.create({
    data: { tenantId: gate.guard.tenantId, actor: gate.guard.account.id, action: "credential.stored", target: row.id },
  });
  // The secret itself is never echoed back — only this confirmation.
  return ok({ stored: true, connectorId: row.id, authType: body.authType }, 201);
}

export async function DELETE(request: Request) {
  const gate = await requirePermission(request, "integrations.manage");
  if (!gate.ok) return gate.response;
  const url = new URL(request.url);
  const connectorRowId = url.searchParams.get("connectorRowId") ?? "";
  const row = await db.integrationConnector.findUnique({ where: { id: connectorRowId } });
  if (!row || row.tenantId !== gate.guard.tenantId) return ok({ error: "Connector not found" }, 404);
  await revokeCredential(row.id, gate.guard.account.id);
  return ok({ revoked: true, connectorId: row.id });
}
