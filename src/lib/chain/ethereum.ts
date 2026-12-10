import {
  createPublicClient,
  encodeFunctionData,
  fallback,
  http,
  type Chain,
  type Hex,
  type PublicClient,
} from "viem";
import { mainnet, sepolia } from "viem/chains";
import { db } from "@/lib/db";
import type { ChainEnv } from "./config";
import type { TransactionSigner } from "./signer";

/**
 * TAVYRA Proof Relay — Ethereum publisher (viem).
 *
 * Chain ID verification → nonce management → EIP-1559 fee estimation →
 * gas estimation → simulation (eth_call) → signing → submission →
 * receipt tracking → reverted detection → finalized-block monitoring.
 * A transaction is not labelled FINALIZED until its receipt sits at or
 * below the finalized block head.
 */

export const REGISTRY_ABI = [
  {
    type: "function",
    name: "anchorBatch",
    stateMutability: "nonpayable",
    inputs: [
      { name: "batchId", type: "bytes32" },
      { name: "merkleRoot", type: "bytes32" },
      { name: "schemaVersion", type: "uint32" },
      { name: "leafCount", type: "uint32" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "batchExists",
    stateMutability: "view",
    inputs: [{ name: "batchId", type: "bytes32" }],
    outputs: [{ type: "bool" }],
  },
] as const;

export function ethChainFor(env: ChainEnv): Chain {
  if (env.ETH_CHAIN_ID === "11155111") return sepolia;
  if (env.ETH_CHAIN_ID === "31337") {
    return { ...sepolia, id: 31337, name: "Anvil Local" };
  }
  return mainnet;
}

export function ethPublicClient(env: ChainEnv): PublicClient {
  const transports = [http(env.ETH_RPC_HTTP_URL)];
  if (env.ETH_RPC_FALLBACK_URL) transports.push(http(env.ETH_RPC_FALLBACK_URL));
  return createPublicClient({ chain: ethChainFor(env), transport: fallback(transports) });
}

export interface EthBroadcastInput {
  env: ChainEnv;
  registry: Hex;
  batchId: Hex;
  merkleRoot: Hex;
  schemaVersion: number;
  leafCount: number;
  signer: TransactionSigner;
}

export interface EthBroadcastResult {
  txHash: Hex;
  blockNumber: bigint;
  status: "success" | "reverted";
  gasUsed: bigint;
  effectiveGasPrice: bigint;
}

/** Full broadcast pipeline. Throws before signing when anything is off. */
export async function broadcastEthereumAnchor(input: EthBroadcastInput): Promise<EthBroadcastResult> {
  const client = ethPublicClient(input.env);
  const actualChainId = await client.getChainId();
  if (actualChainId !== Number(input.env.ETH_CHAIN_ID)) {
    throw new Error(`Chain ID mismatch: RPC reports ${actualChainId}, expected ${input.env.ETH_CHAIN_ID} — refusing to sign`);
  }
  const publisher = await input.signer.address();
  const [nonce, fees] = await Promise.all([
    client.getTransactionCount({ address: publisher }),
    client.estimateFeesPerGas(),
  ]);
  if (!fees.maxFeePerGas || !fees.maxPriorityFeePerGas) throw new Error("Fee estimation failed — refusing to sign");
  const call = {
    address: input.registry,
    abi: REGISTRY_ABI,
    functionName: "anchorBatch",
    args: [input.batchId, input.merkleRoot, input.schemaVersion, input.leafCount],
    account: publisher,
  } as const;
  const gas = await client.estimateContractGas(call);
  await client.simulateContract({ ...call, blockTag: "latest" });
  const signed = await input.signer.signEthereumTransaction({
    to: input.registry,
    data: encodeFunctionData({ abi: REGISTRY_ABI, functionName: "anchorBatch", args: [input.batchId, input.merkleRoot, input.schemaVersion, input.leafCount] }),
    chainId: actualChainId,
    nonce,
    maxFeePerGas: fees.maxFeePerGas,
    maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
    gas,
  });
  const txHash = await client.sendRawTransaction({ serializedTransaction: signed });
  const receipt = await client.waitForTransactionReceipt({ hash: txHash, confirmations: 1, timeout: 180_000 });
  if (receipt.status === "reverted") {
    throw new Error(`Transaction ${txHash} reverted on-chain`);
  }
  return {
    txHash,
    blockNumber: receipt.blockNumber,
    status: "success",
    gasUsed: receipt.gasUsed,
    effectiveGasPrice: receipt.effectiveGasPrice,
  };
}

/** Finalized when the receipt block is at or below the finalized head. */
export async function ethereumFinalized(env: ChainEnv, receiptBlock: bigint): Promise<boolean> {
  const client = ethPublicClient(env);
  const finalized = await client.getBlock({ blockTag: "finalized" });
  return (finalized.number ?? BigInt(0)) >= receiptBlock;
}

export async function recordEthereumReceipt(anchorId: string, result: EthBroadcastResult, feeWei: string) {
  await db.chainAnchor.update({
    where: { id: anchorId },
    data: { txRef: result.txHash, status: "INCLUDED", slotOrBlock: result.blockNumber.toString(), confirmations: 1 },
  });
  await db.chainFeeRecord.create({
    data: { networkKey: "ethereum-mainnet", anchorId, amountWei: feeWei, note: `gas ${result.gasUsed} @ ${result.effectiveGasPrice}` },
  });
}
