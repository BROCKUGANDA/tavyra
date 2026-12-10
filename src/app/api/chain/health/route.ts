import { db } from "@/lib/db";
import { ok, requirePermission } from "@/lib/integrations/guard";
import { ensureNetworks } from "@/lib/chain/networks";
import { chainEnv, publishingGates } from "@/lib/chain/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Chain operations health: networks, contracts, pending anchors, gates. */
export async function GET(request: Request) {
  const gate = await requirePermission(request, "chain.view");
  if (!gate.ok) return gate.response;
  const networks = await ensureNetworks();
  const [contracts, queued, failed, finalized, feeRecords] = await Promise.all([
    db.chainContract.findMany(),
    db.chainAnchor.count({ where: { status: "QUEUED" } }),
    db.chainAnchor.count({ where: { status: { in: ["FAILED", "NEEDS_RECONCILIATION"] } } }),
    db.chainAnchor.count({ where: { status: "FINALIZED" } }),
    db.chainFeeRecord.count(),
  ]);
  const env = chainEnv();
  return ok({
    mode: env.TAVYRA_CHAIN_MODE,
    publishingGates: publishingGates(env),
    networks: networks.map((row) => ({
      key: row.key,
      mode: row.mode,
      publishingEnabled: row.publishingEnabled,
      contractDeployed: contracts.some((c) => c.networkKey === row.key && c.address !== ""),
    })),
    queues: { queued, failed, finalized, feeRecords },
  });
}
