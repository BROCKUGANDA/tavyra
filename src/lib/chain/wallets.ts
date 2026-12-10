import { randomBytes } from "node:crypto";
import { z } from "zod";
import { verifyMessage } from "viem";
import type { Hex } from "viem";
import { PublicKey } from "@solana/web3.js";
import nacl from "tweetnacl";
import { db } from "@/lib/db";

/**
 * TAVYRA Proof Relay — wallet authentication.
 *
 * Challenge/response only: SIWE-style messages for Ethereum (verified with
 * viem ecrecover) and domain-bound nonce messages for Solana (verified
 * with ed25519). Nonces are single-use with a 10-minute expiry. Wallet
 * ownership never implies real-world identity and is never required to
 * submit a report.
 */

const CHALLENGE_TTL_MS = 10 * 60 * 1000;
const DOMAIN = "tavyra.aiazimara.com";

const networkSchema = z.enum(["ethereum", "solana"]);
const addressSchemas = {
  ethereum: z.string().regex(/^0x[0-9a-fA-F]{40}$/),
  solana: z.string().min(32).max(48),
};

function challengeMessage(network: "ethereum" | "solana", address: string, nonce: string, issuedAt: string, expiresAt: string): string {
  if (network === "ethereum") {
    return `${DOMAIN} wants you to sign in with your Ethereum account:\n${address}\n\nSign in to TAVYRA for proof verification and attestations.\n\nURI: https://${DOMAIN}/\nVersion: 1\nChain ID: 1\nNonce: ${nonce}\nIssued At: ${issuedAt}\nExpiration Time: ${expiresAt}`;
  }
  return `TAVYRA Solana sign-in\nDomain: ${DOMAIN}\nAddress: ${address}\nNonce: ${nonce}\nIssued At: ${issuedAt}\nExpiration Time: ${expiresAt}\nPurpose: proof verification and attestations`;
}

/** Issue a fresh challenge. Old outstanding challenges for the same account are revoked. */
export async function issueChallenge(memberId: string, network: "ethereum" | "solana", address: string) {
  const parsed = z.object({ network: networkSchema, address: addressSchemas[network] }).parse({ network, address });
  await db.walletChallenge.deleteMany({ where: { memberId, network: parsed.network, consumedAt: null } });
  const nonce = randomBytes(16).toString("hex");
  const issuedAt = new Date();
  const expiresAt = new Date(Date.now() + CHALLENGE_TTL_MS);
  const message = challengeMessage(parsed.network, parsed.address, nonce, issuedAt.toISOString(), expiresAt.toISOString());
  const row = await db.walletChallenge.create({
    data: { memberId, network: parsed.network, address: parsed.address, nonce, message, expiresAt },
  });
  return { challengeId: row.id, message, expiresAt: expiresAt.toISOString() };
}

function verifyEthereumSignature(message: string, signatureHex: string, address: string): Promise<boolean> {
  if (!/^0x[0-9a-fA-F]{40}$/.test(address) || !/^0x[0-9a-fA-F]{130}$/.test(signatureHex)) return Promise.resolve(false);
  return verifyMessage({ address: address as `0x${string}`, message, signature: signatureHex as `0x${string}` }).catch(() => false);
}

function verifySolanaSignature(message: string, signatureBase64: string, addressBase58: string): boolean {
  try {
    const publicKey = new PublicKey(addressBase58).toBytes();
    const signature = Buffer.from(signatureBase64, "base64");
    if (signature.length !== 64) return false;
    return nacl.sign.detached.verify(Buffer.from(message, "utf8"), signature, publicKey);
  } catch {
    return false;
  }
}

/**
 * Verify a signed challenge and link the wallet. Consumes the nonce —
 * replays fail. Linking an address the member already holds refreshes it.
 */
export async function verifyChallenge(memberId: string, network: "ethereum" | "solana", signature: string) {
  const challenge = await db.walletChallenge.findFirst({
    where: { memberId, network, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!challenge) throw new Error("No outstanding challenge — request a fresh one");
  if (challenge.expiresAt.getTime() <= Date.now()) throw new Error("Challenge expired — request a fresh one");
  const valid =
    network === "ethereum"
      ? await verifyEthereumSignature(challenge.message, signature, challenge.address)
      : verifySolanaSignature(challenge.message, signature, challenge.address);
  if (!valid) throw new Error("Signature does not match the challenged address");
  const consumedAt = new Date();
  const consumed = await db.walletChallenge.updateMany({
    where: { id: challenge.id, memberId, network, consumedAt: null, expiresAt: { gt: consumedAt } },
    data: { consumedAt },
  });
  if (consumed.count !== 1) throw new Error("No outstanding challenge — request a fresh one");
  const existing = await db.walletAccount.findUnique({
    where: { network_address: { network, address: challenge.address } },
  });
  if (existing) {
    if (existing.memberId !== memberId && existing.revokedAt === null) {
      throw new Error("Wallet is already linked to another member");
    }
    return db.walletAccount.update({
      where: { id: existing.id },
      data: { memberId, verifiedAt: new Date(), revokedAt: null },
    });
  }
  try {
    return await db.walletAccount.create({
      data: { memberId, network, address: challenge.address, verifiedAt: new Date() },
    });
  } catch (error) {
    const winner = await db.walletAccount.findUnique({
      where: { network_address: { network, address: challenge.address } },
    });
    if (!winner) throw error;
    if (winner.memberId !== memberId && winner.revokedAt === null) {
      throw new Error("Wallet is already linked to another member");
    }
    return db.walletAccount.update({
      where: { id: winner.id },
      data: { memberId, verifiedAt: new Date(), revokedAt: null },
    });
  }
}

export function unlinkWallet(memberId: string, walletId: string) {
  return db.walletAccount.updateMany({
    where: { id: walletId, memberId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
