import { db } from "@/lib/db";
import { ok, requirePermission } from "@/lib/integrations/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Fee ledger: every record is actual measured spend (zero until broadcasting exists). */
export async function GET(request: Request) {
  const gate = await requirePermission(request, "chain.view");
  if (!gate.ok) return gate.response;
  const records = await db.chainFeeRecord.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  return ok({
    records: records.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
    note: "No on-chain spend has occurred. Records appear here only from real broadcasts.",
  });
}
