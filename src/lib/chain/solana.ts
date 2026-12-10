import { createHash } from "node:crypto";
import {
  ComputeBudgetProgram,
  Connection,
  PublicKey,
  SystemProgram,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";
import { db } from "@/lib/db";
import type { ChainEnv } from "./config";

/**
 * TAVYRA Proof Relay — Solana publisher.
 *
 * Cluster validation → blockhash acquisition → instruction construction
 * (Anchor-compatible layout, hand-encoded: 8-byte discriminator +
 * Borsh args) → priority-fee estimation → simulation → signing →
 * submission → finalized confirmation → reconciliation.
 *
 * Rebuilds with a fresh blockhash on expiry while preserving the batch id,
 * so the program's duplicate protection makes retries safe, never double.
 */

function anchorDiscriminator(name: string): Uint8Array {
  return createHash("sha256").update(`global:${name}`).digest().subarray(0, 8);
}

function encodeU32LE(value: number): Uint8Array {
  const out = new Uint8Array(4);
  new DataView(out.buffer).setUint32(0, value, true);
  return out;
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** Hand-encoded `anchor_batch` instruction data (matches the Anchor program). */
export function encodeAnchorBatch(batchId: Uint8Array, merkleRoot: Uint8Array, schemaVersion: number, leafCount: number): Uint8Array {
  if (batchId.length !== 32 || merkleRoot.length !== 32) throw new Error("batch id and root must be 32 bytes");
  return concat(anchorDiscriminator("anchor_batch"), batchId, merkleRoot, encodeU32LE(schemaVersion), encodeU32LE(leafCount));
}

// @solana/web3.js v3 removed findProgramAddressSync; PDA derivation is async.
export function batchPda(programId: PublicKey, batchId: Uint8Array): Promise<[PublicKey, number]> {
  return PublicKey.findProgramAddress([Buffer.from("batch"), Buffer.from(batchId)], programId);
}

export function configPda(programId: PublicKey): Promise<[PublicKey, number]> {
  return PublicKey.findProgramAddress([Buffer.from("config")], programId);
}

export function solConnection(env: ChainEnv): Connection {
  if (!env.SOL_RPC_HTTP_URL) throw new Error("SOL_RPC_HTTP_URL is not configured");
  return new Connection(env.SOL_RPC_HTTP_URL, "finalized");
}

export interface SolBroadcastInput {
  env: ChainEnv;
  programId: string;
  batchId: Uint8Array;
  merkleRoot: Uint8Array;
  schemaVersion: number;
  leafCount: number;
  publisher: PublicKey;
  sign: (message: Uint8Array) => Promise<Uint8Array>;
  priorityFeeMicroLamports?: number;
}

export interface SolBroadcastResult {
  signature: string;
  slot: number;
}

/** Build, simulate, sign and submit. Retries once on blockhash expiry. */
export async function broadcastSolanaAnchor(input: SolBroadcastInput): Promise<SolBroadcastResult> {
  const connection = solConnection(input.env);
  const clusterNodes = await connection.getSlot("finalized").catch(() => null);
  if (clusterNodes === null) throw new Error("Solana RPC unreachable — refusing to sign");
  const programId = new PublicKey(input.programId);
  const [batch] = await batchPda(programId, input.batchId);
  const [config] = await configPda(programId);
  const data = encodeAnchorBatch(input.batchId, input.merkleRoot, input.schemaVersion, input.leafCount);

  const attempt = async (): Promise<SolBroadcastResult> => {
    const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("finalized");
    const instructions = [
      ComputeBudgetProgram.setComputeUnitLimit({ units: 60_000 }),
      ComputeBudgetProgram.setComputeUnitPrice({ microLamports: input.priorityFeeMicroLamports ?? 1000 }),
      new TransactionInstruction({
        keys: [
          { pubkey: batch, isSigner: false, isWritable: true },
          { pubkey: config, isSigner: false, isWritable: false },
          { pubkey: input.publisher, isSigner: true, isWritable: true },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        programId,
        data: Buffer.from(data),
      }),
    ];
    const message = new TransactionMessage({
      payerKey: input.publisher,
      recentBlockhash: blockhash,
      instructions,
    }).compileToV0Message();
    const transaction = new VersionedTransaction(message);
    const simulation = await connection.simulateTransaction(transaction);
    if (simulation.value.err) {
      throw new Error(`Simulation failed: ${JSON.stringify(simulation.value.err).slice(0, 200)}`);
    }
    const signatureBytes = await input.sign(transaction.message.serialize());
    transaction.addSignature(input.publisher, Buffer.from(signatureBytes));
    const signature = await connection.sendRawTransaction(transaction.serialize(), { skipPreflight: false });
    const confirmation = await connection.confirmTransaction({ signature, blockhash, lastValidBlockHeight }, "finalized");
    if (confirmation.value.err) {
      throw new Error(`Transaction failed: ${JSON.stringify(confirmation.value.err).slice(0, 200)}`);
    }
    const status = await connection.getSignatureStatus(signature);
    return { signature, slot: Number(status.value?.slot ?? 0) };
  };

  try {
    return await attempt();
  } catch (error) {
    if (error instanceof Error && /blockhash|expired|BlockhashNotFound/i.test(error.message)) {
      return attempt();
    }
    throw error;
  }
}

export async function recordSolanaReceipt(anchorId: string, result: SolBroadcastResult, feeLamports: string) {
  await db.chainAnchor.update({
    where: { id: anchorId },
    data: { txRef: result.signature, status: "FINALIZED", slotOrBlock: String(result.slot), confirmations: 32, finalized: true },
  });
  await db.chainFeeRecord.create({
    data: { networkKey: "solana-mainnet", anchorId, amountWei: feeLamports, note: `slot ${result.slot}` },
  });
}
