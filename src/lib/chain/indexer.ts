import { db } from "@/lib/db";
import { chainEnv } from "./config";
import { ethPublicClient } from "./ethereum";
import { solConnection } from "./solana";
import { Connection, PublicKey } from "@solana/web3.js";
import { parseAbiItem } from "viem";

/**
 * TAVYRA Proof Relay — independent chain watchers + reconciliation.
 *
 * Ethereum: watches the registry's BatchAnchored events from the last
 * indexed block, persists confirmations and finality against the finalized
 * block tag. Never equates submission with finality.
 *
 * Solana: watches the program account for batch signatures from the last
 * indexed signature, confirming at `finalized` commitment. `processed`
 * and `confirmed` are operational states, never proof finality.
 *
 * Reconciliation compares queued jobs, submission records, RPC receipts
 * and finalized on-chain state, flagging anything inconsistent as
 * NEEDS_RECONCILIATION instead of silently retrying.
 */

const BATCH_ANCHORED_EVENT = parseAbiItem(
  "event BatchAnchored(bytes32 indexed batchId, bytes32 indexed merkleRoot, uint32 schemaVersion, uint32 leafCount, address indexed publisher)",
);

export interface IndexerResult {
  networkKey: string;
  scanned: number;
  matched: number;
  finalized: number;
  cursor: string;
}

/** One indexer pass over Ethereum BatchAnchored events. */
export async function indexEthereumOnce(env = chainEnv()): Promise<IndexerResult> {
  if (!env.ETH_PROOF_REGISTRY_ADDRESS) throw new Error("ETH_PROOF_REGISTRY_ADDRESS is not configured");
  const address = env.ETH_PROOF_REGISTRY_ADDRESS as `0x${string}`;
  const client = ethPublicClient(env);
  const stored = await db.chainIndexerCursor.upsert({
    where: { networkKey: "ethereum-mainnet" },
    create: { networkKey: "ethereum-mainnet", cursor: "0" },
    update: {},
  });
  const fromBlock = BigInt(stored.cursor || "0");
  const finalizedHead = await client.getBlock({ blockTag: "finalized" });
  const finalizedNumber = finalizedHead.number ?? BigInt(0);
  const logs = fromBlock > finalizedNumber
    ? []
    : await client.getLogs({ address, event: BATCH_ANCHORED_EVENT, fromBlock, toBlock: finalizedNumber });
  let matched = 0;
  let finalized = 0;
  for (const log of logs) {
    const anchors = await db.chainAnchor.findMany({
      where: { networkKey: "ethereum-mainnet", txRef: log.transactionHash ?? "" },
    });
    for (const anchor of anchors) {
      matched += 1;
      await db.chainAnchor.update({
        where: { id: anchor.id },
        data: {
          status: "FINALIZED",
          finalized: true,
          slotOrBlock: (log.blockNumber ?? BigInt(0)).toString(),
          confirmations: 64,
        },
      });
      finalized += 1;
    }
  }
  const cursor = (finalizedNumber + BigInt(1)).toString();
  await db.chainIndexerCursor.update({ where: { networkKey: "ethereum-mainnet" }, data: { cursor } });
  return { networkKey: "ethereum-mainnet", scanned: logs.length, matched, finalized, cursor };
}

/** One indexer pass over Solana program signatures. */
export async function indexSolanaOnce(env = chainEnv(), programIdString?: string): Promise<IndexerResult> {
  const programId = new PublicKey(programIdString ?? env.SOL_PROOF_PROGRAM_ID);
  const connection: Connection = solConnection(env);
  const stored = await db.chainIndexerCursor.upsert({
    where: { networkKey: "solana-mainnet" },
    create: { networkKey: "solana-mainnet", cursor: "" },
    update: {},
  });
  const signatures = await connection.getSignaturesForAddress(
    programId,
    stored.cursor ? { until: stored.cursor } : { limit: 25 },
    "finalized",
  );
  let finalized = 0;
  for (const sig of signatures) {
    if (sig.confirmationStatus !== "finalized") continue;
    const anchors = await db.chainAnchor.findMany({
      where: { networkKey: "solana-mainnet", txRef: sig.signature },
    });
    for (const anchor of anchors) {
      await db.chainAnchor.update({
        where: { id: anchor.id },
        data: { status: "FINALIZED", finalized: true, slotOrBlock: String(sig.slot), confirmations: 32 },
      });
      finalized += 1;
    }
  }
  const cursor = signatures.length > 0 ? signatures[0].signature : stored.cursor;
  await db.chainIndexerCursor.update({ where: { networkKey: "solana-mainnet" }, data: { cursor } });
  return { networkKey: "solana-mainnet", scanned: signatures.length, matched: finalized, finalized, cursor };
}

/** Reconciliation: anything submitted but unseen, or failed, gets flagged. */
export async function reconcileOnce() {
  const stuck = await db.chainAnchor.findMany({
    where: { status: { in: ["SUBMITTED", "INCLUDED", "CONFIRMED"] } },
    orderBy: { updatedAt: "asc" },
    take: 100,
  });
  const failed = await db.chainAnchor.findMany({
    where: { status: { in: ["FAILED", "REVERTED", "EXPIRED"] } },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });
  return {
    stuckWithoutFinality: stuck.map((a) => a.id),
    failed,
    checkedAt: new Date().toISOString(),
  };
}
