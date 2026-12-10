import { z } from "zod";

/**
 * TAVYRA Proof Relay — chain configuration and release gates.
 *
 * Default mode is development. Publishing stays disabled unless EVERY gate
 * passes: explicit enablement, a configured RPC, a deployed contract or
 * program address, and a signer reference. RPC presence alone never enables
 * publishing.
 */

const chainEnvSchema = z.object({
  TAVYRA_CHAIN_MODE: z.enum(["development", "testnet", "mainnet"]).default("development"),
  ETH_CHAIN_ID: z.string().default("1"),
  ETH_RPC_HTTP_URL: z.string().default(""),
  ETH_RPC_FALLBACK_URL: z.string().default(""),
  ETH_PROOF_REGISTRY_ADDRESS: z.string().default(""),
  ETH_PUBLISHER_SIGNER_REFERENCE: z.string().default(""),
  SOL_CLUSTER: z.string().default("mainnet-beta"),
  SOL_RPC_HTTP_URL: z.string().default(""),
  SOL_RPC_FALLBACK_URL: z.string().default(""),
  SOL_PROOF_PROGRAM_ID: z.string().default(""),
  SOL_PUBLISHER_SIGNER_REFERENCE: z.string().default(""),
  CHAIN_ANCHOR_ENABLED: z.string().default("false"),
  CHAIN_MAX_DAILY_SPEND: z.string().default("0"),
  CHAIN_MAX_RETRY_ATTEMPTS: z.string().default("3"),
  CHAIN_REQUIRE_FINALITY: z.string().default("true"),
  CHAIN_MERKLE_BATCH_INTERVAL_SECONDS: z.string().default("300"),
  CHAIN_MERKLE_MAX_LEAVES: z.string().default("50"),
});

export type ChainEnv = z.infer<typeof chainEnvSchema>;

export function chainEnv(source: NodeJS.ProcessEnv = process.env): ChainEnv {
  return chainEnvSchema.parse({
    TAVYRA_CHAIN_MODE: source.TAVYRA_CHAIN_MODE,
    ETH_CHAIN_ID: source.ETH_CHAIN_ID,
    ETH_RPC_HTTP_URL: source.ETH_RPC_HTTP_URL,
    ETH_RPC_FALLBACK_URL: source.ETH_RPC_FALLBACK_URL,
    ETH_PROOF_REGISTRY_ADDRESS: source.ETH_PROOF_REGISTRY_ADDRESS,
    ETH_PUBLISHER_SIGNER_REFERENCE: source.ETH_PUBLISHER_SIGNER_REFERENCE,
    SOL_CLUSTER: source.SOL_CLUSTER,
    SOL_RPC_HTTP_URL: source.SOL_RPC_HTTP_URL,
    SOL_RPC_FALLBACK_URL: source.SOL_RPC_FALLBACK_URL,
    SOL_PROOF_PROGRAM_ID: source.SOL_PROOF_PROGRAM_ID,
    SOL_PUBLISHER_SIGNER_REFERENCE: source.SOL_PUBLISHER_SIGNER_REFERENCE,
    CHAIN_ANCHOR_ENABLED: source.CHAIN_ANCHOR_ENABLED,
    CHAIN_MAX_DAILY_SPEND: source.CHAIN_MAX_DAILY_SPEND,
    CHAIN_MAX_RETRY_ATTEMPTS: source.CHAIN_MAX_RETRY_ATTEMPTS,
    CHAIN_REQUIRE_FINALITY: source.CHAIN_REQUIRE_FINALITY,
    CHAIN_MERKLE_BATCH_INTERVAL_SECONDS: source.CHAIN_MERKLE_BATCH_INTERVAL_SECONDS,
    CHAIN_MERKLE_MAX_LEAVES: source.CHAIN_MERKLE_MAX_LEAVES,
  });
}

export interface ReleaseGate {
  ok: boolean;
  reasons: string[];
}

/** Every gate must pass before any transaction is signed or broadcast. */
export function publishingGates(env: ChainEnv): ReleaseGate {
  const reasons: string[] = [];
  if (env.CHAIN_ANCHOR_ENABLED !== "true") reasons.push("CHAIN_ANCHOR_ENABLED is not true");
  if (env.TAVYRA_CHAIN_MODE !== "mainnet" && env.TAVYRA_CHAIN_MODE !== "testnet") {
    reasons.push("TAVYRA_CHAIN_MODE must be testnet or mainnet (currently development)");
  }
  if (!env.ETH_RPC_HTTP_URL) reasons.push("ETH_RPC_HTTP_URL is not configured");
  if (!env.ETH_PROOF_REGISTRY_ADDRESS) reasons.push("ETH_PROOF_REGISTRY_ADDRESS is not configured");
  if (!env.ETH_PUBLISHER_SIGNER_REFERENCE) reasons.push("ETH_PUBLISHER_SIGNER_REFERENCE is not configured");
  if (!env.SOL_RPC_HTTP_URL) reasons.push("SOL_RPC_HTTP_URL is not configured");
  if (!env.SOL_PROOF_PROGRAM_ID) reasons.push("SOL_PROOF_PROGRAM_ID is not configured");
  if (!env.SOL_PUBLISHER_SIGNER_REFERENCE) reasons.push("SOL_PUBLISHER_SIGNER_REFERENCE is not configured");
  return { ok: reasons.length === 0, reasons };
}

export function isAddressLike(value: string): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(value);
}
