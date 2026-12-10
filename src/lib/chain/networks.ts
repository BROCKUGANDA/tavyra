import { db } from "@/lib/db";
import { chainEnv } from "./config";

export const NETWORKS = [
  { key: "ethereum-mainnet", chainId: "1", cluster: "", explorer: "https://etherscan.io" },
  { key: "solana-mainnet", chainId: "", cluster: "mainnet-beta", explorer: "https://explorer.solana.com?cluster=mainnet-beta" },
] as const;

/** Ensure the two mainnet network rows exist (idempotent). */
export async function ensureNetworks() {
  const env = chainEnv();
  for (const network of NETWORKS) {
    await db.chainNetwork.upsert({
      where: { key: network.key },
      create: {
        key: network.key,
        chainId: network.chainId,
        cluster: network.cluster,
        mode: env.TAVYRA_CHAIN_MODE,
        publishingEnabled: false,
        rpcLabel: "unconfigured",
      },
      update: { chainId: network.chainId, cluster: network.cluster, mode: env.TAVYRA_CHAIN_MODE },
    });
  }
  return db.chainNetwork.findMany({ orderBy: { key: "asc" } });
}
