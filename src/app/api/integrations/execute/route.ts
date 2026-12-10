import { can } from "@/lib/account-catalog";
import { approveReceipt, executeGoverned } from "@/lib/integrations";
import { db } from "@/lib/db";
import { BodyLimitError } from "@/lib/server-request";
import { ok, readJsonBody, requirePermission } from "@/lib/integrations/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Command receipts — the honest execution ledger. */
export async function GET(request: Request) {
  const gate = await requirePermission(request, "integrations.view");
  if (!gate.ok) return gate.response;
  const receipts = await db.commandReceipt.findMany({
    where: { tenantId: gate.guard.tenantId },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return ok({
    receipts: receipts.map((r) => ({
      ...r,
      approvedAt: r.approvedAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    })),
  });
}

/**
 * Mutations ride POST with ?action= — some edges filter PUT/PATCH/DELETE.
 * Errors map to meaning: 403 policy/tenant, 404 unknown target, 400 bad
 * command. Nothing here throws an unhandled 500 for expected refusals.
 */
export async function POST(request: Request) {
  const gate = await requirePermission(request, "integrations.manage");
  if (!gate.ok) return gate.response;
  const url = new URL(request.url);
  const action = url.searchParams.get("action") ?? "execute";
  let rawBody: unknown;
  try {
    rawBody = await readJsonBody(request, 65_536);
  } catch (error) {
    return ok(
      { error: error instanceof BodyLimitError ? error.message : "Malformed JSON request body." },
      error instanceof BodyLimitError ? 413 : 400,
    );
  }
  const body = (
    rawBody && typeof rawBody === "object" && !Array.isArray(rawBody) ? rawBody : {}
  ) as Record<string, unknown>;

  if (action === "approve") {
    if (!can(gate.guard.account.role, "ops.approve")) {
      return ok({ error: "Consequential approvals require ops.approve" }, 403);
    }
    try {
      const receipt = await approveReceipt(
        String(body.receiptId ?? ""),
        gate.guard.account.id,
        (body.payload ?? {}) as Record<string, unknown>,
        gate.guard.tenantId,
      );
      return ok({ receipt });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Approval failed";
      return ok({ error: message.slice(0, 200) }, /different tenant/.test(message) ? 403 : 400);
    }
  }

  if (action === "execute") {
    try {
      const receipt = await executeGoverned(
        {
          connectorRowId: String(body.connectorRowId ?? ""),
          agent: String(body.agent ?? ""),
          tool: String(body.tool ?? ""),
          command: String(body.command ?? ""),
          payload: (body.payload ?? {}) as Record<string, unknown>,
          actorId: gate.guard.account.id,
          idempotencyKey: typeof body.idempotencyKey === "string" ? body.idempotencyKey.trim() : "",
        },
        gate.guard.tenantId,
      );
      return ok({ receipt }, 201);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Execution failed";
      const status = /not found/i.test(message)
        ? 404
        : /Refused|different tenant|allowlist/i.test(message)
          ? 403
          : 400;
      return ok({ error: message.slice(0, 300) }, status);
    }
  }

  return ok({ error: "Unknown action" }, 400);
}
