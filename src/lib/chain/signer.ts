import { z } from "zod";

/**
 * TAVYRA Proof Relay — signer backends.
 *
 * Private keys must never enter browser bundles, API responses, logs, Git,
 * or unencrypted plaintext environment values. The coordinator only ever
 * sees this minimal interface: sign one prepared payload at a time.
 *
 * - `EnvKeySigner`: explicit test keys (anvil fixtures, testnet drills)
 *   ONLY. It refuses mainnet unconditionally.
 * - `KmsSigner`: production backend behind a KMS reference. Unimplemented
 *   until the Stage 6 key-management review names the provider.
 */

export interface PreparedEthereumTransaction {
  to: `0x${string}`;
  data: `0x${string}`;
  chainId: number;
  nonce: number;
  maxFeePerGas: bigint;
  maxPriorityFeePerGas: bigint;
  gas: bigint;
}

export interface TransactionSigner {
  readonly backend: string;
  address(): Promise<`0x${string}`>;
  signEthereumTransaction(tx: PreparedEthereumTransaction): Promise<`0x${string}`>;
  signSolanaMessage(message: Uint8Array): Promise<Uint8Array>;
}

const hexKeySchema = z.string().regex(/^0x[0-9a-fA-F]{64}$/);

/** Test-only signer. Mainnet use is refused structurally, not by policy. */
export class EnvKeySigner implements TransactionSigner {
  readonly backend = "env-key:test-only";
  private readonly key: `0x${string}`;

  constructor(hexKey: string, chainId: number) {
    if (chainId === 1) {
      throw new Error("EnvKeySigner refuses Ethereum Mainnet — use the KMS backend");
    }
    this.key = hexKeySchema.parse(hexKey) as `0x${string}`;
  }

  async address(): Promise<`0x${string}`> {
    const { privateKeyToAccount } = await import("viem/accounts");
    return privateKeyToAccount(this.key).address;
  }

  async signEthereumTransaction(tx: PreparedEthereumTransaction): Promise<`0x${string}`> {
    if (tx.chainId === 1) throw new Error("EnvKeySigner refuses Ethereum Mainnet");
    const { privateKeyToAccount } = await import("viem/accounts");
    const account = privateKeyToAccount(this.key);
    return account.signTransaction({ ...tx, type: "eip1559" });
  }

  async signSolanaMessage(message: Uint8Array): Promise<Uint8Array> {
    throw new Error("EnvKeySigner holds no Solana key in this build — fund the KMS backend first");
  }
}

/** Production KMS backend — reference holder until Stage 6 names the provider. */
export class KmsSigner implements TransactionSigner {
  readonly backend: string;
  constructor(keyReference: string) {
    if (!keyReference) throw new Error("KMS key reference is required");
    this.backend = `kms:${keyReference.slice(0, 24)}`;
  }
  async address(): Promise<`0x${string}`> {
    throw new Error("KMS backend is not configured — complete the Stage 6 key-management review");
  }

  signEthereumTransaction(): Promise<`0x${string}`> {
    throw new Error("KMS backend is not configured — complete the Stage 6 key-management review");
  }

  signSolanaMessage(): Promise<Uint8Array> {
    throw new Error("KMS backend is not configured — complete the Stage 6 key-management review");
  }
}
