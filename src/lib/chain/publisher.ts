import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { chainEnv, publishingGates } from "./config";
import { KmsSigner } from "./signer";
import { broadcastEthereumAnchor, ethereumFinalized, recordEthereumReceipt } from "./ethereum";

/**
 * TAVYRA Proof Relay — transaction coordinator.
 *
 * Execution process: schema validation → root verification → policy
 * evaluation → idempotency → network selection → fee estimation →
 * signing authorization → simulation → submission → receipt tracking →
 * finality verification → database reconciliation → publication.
 *
 * In development mode the pipeline advances to SIMULATED with an honest
 * dry-run receipt: no signature is created and nothing is broadcast.
 * Broadcasting requires every release gate in config.ts, and duplicate
 * batch ids revert on-chain instead of forking state.
 */

export type AnchorStatus =
  | "QUEUED" | "PREPARED" | "SIMULATED" | "SUBMITTED" | "INCLUDED"
  | "CONFIRMED" | "FINALIZED" | "FAILED" | "REVERTED" | "EXPIRED"
  | "NEEDS_RECONCILIATION";

export interface DryRunResult {
  anchorId: string;
  networkKey: string;
  status: AnchorStatus;
  detail: string;
}

/** On-chain batch id: sha256 of the opaque internal batch id. */
export function onChainBatchId(internalBatchId: string): `0x${string}` {
  return `0x${createHash("sha256").update(internalBatchId, "utf8").digest("hex")}`;
}

function asBytes32(hex: string, label: string): `0x${string}` {
  if (!/^0x[0-9a-fA-F]{64}$/.test(hex)) throw new Error(`Stored ${label} is not a 32-byte hash — refusing to broadcast`);
  return hex as `0x${string}`;
}

/** Advance one anchor job as far as the configuration allows. */
export async function advanceAnchor(anchorRowId: string, actorId: string): Promise<DryRunResult> {
  const anchor = await db.chainAnchor.findUniqueOrThrow({ where: { id: anchorRowId } });
  if (anchor.finalized) {
    return { anchorId: anchor.id, networkKey: anchor.networkKey, status: "FINALIZED", detail: "Already finalized" };
  }
  if (anchor.status === "SIMULATED") {
    return { anchorId: anchor.id, networkKey: anchor.networkKey, status: "SIMULATED", detail: "Already simulated; no additional receipt created" };
  }
  if (anchor.status === "PREPARED") {
    return { anchorId: anchor.id, networkKey: anchor.networkKey, status: "PREPARED", detail: "Anchor advancement is already in progress" };
  }
  const batch = await db.proofBatch.findUniqueOrThrow({ where: { id: anchor.batchId } });
  if (!batch.merkleRoot || batch.leafCount < 1) {
    throw new Error("Batch root verification failed: empty batch");
  }
  const claimed = await db.chainAnchor.updateMany({
    where: { id: anchor.id, status: anchor.status, finalized: false },
    data: { status: "PREPARED", attempts: { increment: 1 }, error: "" },
  });
  if (claimed.count !== 1) {
    const current = await db.chainAnchor.findUniqueOrThrow({ where: { id: anchor.id } });
    return {
      anchorId: current.id,
      networkKey: current.networkKey,
      status: current.status as AnchorStatus,
      detail: current.status === "SIMULATED" ? "Already simulated; no additional receipt created" : "Anchor advancement is already in progress",
    };
  }
  const env = chainEnv();
  const gates = publishingGates(env);
  if (!gates.ok) {
    // Development mode: honest dry run, no signature, no broadcast.
    const updated = await db.chainAnchor.update({
      where: { id: anchor.id },
      data: {
        status: "SIMULATED",
        error: `SIMULATED ONLY — publishing disabled: ${gates.reasons.join("; ").slice(0, 400)}`,
      },
    });
    await db.chainFeeRecord.create({
      data: { networkKey: anchor.networkKey, anchorId: anchor.id, amountWei: "0", note: `dry-run by ${actorId} — no spend` },
    });
    return {
      anchorId: anchor.id,
      networkKey: anchor.networkKey,
      status: updated.status as AnchorStatus,
      detail: "Dry run complete through simulation. No signature created, nothing broadcast.",
    };
  }

  // Release path: every gate verified above. The KMS backend resolves the
  // configured signer; until Stage 6 names the provider it throws here —
  // loudly, before any signature exists.
  if (anchor.networkKey !== "ethereum-mainnet") {
    throw new Error("Solana broadcast requires the Stage 6 signing backend — development dry-runs only for now");
  }
  const ref = env.ETH_PUBLISHER_SIGNER_REFERENCE;
  const signer = new KmsSigner(ref);
  if (!/^0x[0-9a-fA-F]{40}$/.test(env.ETH_PROOF_REGISTRY_ADDRESS)) {
    throw new Error("ETH_PROOF_REGISTRY_ADDRESS is not a valid contract address — refusing to broadcast");
  }
  const result = await broadcastEthereumAnchor({
    env,
    registry: env.ETH_PROOF_REGISTRY_ADDRESS as `0x${string}`,
    batchId: onChainBatchId(batch.batchId),
    merkleRoot: asBytes32(`0x${batch.merkleRoot}`, "merkle root"),
    schemaVersion: batch.schemaVersion,
    leafCount: batch.leafCount,
    signer,
  });
  const finalized = await ethereumFinalized(env, result.blockNumber);
  await recordEthereumReceipt(anchor.id, result, (result.gasUsed * result.effectiveGasPrice).toString());
  await db.chainAnchor.update({
    where: { id: anchor.id },
    data: { status: finalized ? "FINALIZED" : "CONFIRMED", finalized, confirmations: finalized ? 64 : 12 },
  });
  return {
    anchorId: anchor.id,
    networkKey: anchor.networkKey,
    status: (finalized ? "FINALIZED" : "CONFIRMED") as AnchorStatus,
    detail: `Broadcast ${result.txHash} in block ${result.blockNumber}; finalized=${finalized}`,
  };
}
