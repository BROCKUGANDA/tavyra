import { db } from "@/lib/db";
import { ok, requirePermission } from "@/lib/integrations/guard";
import { ensureNetworks } from "@/lib/chain/networks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Chain networks with deployment state. */
export async function GET(request: Request) {
  const gate = await requirePermission(request, "chain.view");
  if (!gate.ok) return gate.response;
  const rows = await ensureNetworks();
  const contracts = await db.chainContract.findMany();
  return ok({
    networks: rows.map((row) => ({
      key: row.key,
      chainId: row.chainId,
      cluster: row.cluster,
      mode: row.mode,
      publishingEnabled: row.publishingEnabled,
      rpcLabel: row.rpcLabel,
      deployed: contracts.some((c) => c.networkKey === row.key && c.address !== ""),
    })),
  });
}
