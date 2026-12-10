import "../integrations/setup";
import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import nacl from "tweetnacl";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { db } from "@/lib/db";
import { issueChallenge, unlinkWallet, verifyChallenge } from "@/lib/chain/wallets";

async function seedMember(email: string) {
  return db.member.upsert({
    where: { email },
    create: { id: `mbr-${randomBytes(4).toString("hex")}`, name: "Wallet Tester", email, emailVerifiedAt: new Date() },
    update: {},
  });
}

describe("wallet authentication", () => {
  it("links a Solana wallet after a valid signed challenge", async () => {
    const member = await seedMember("sol-wallet@test.example");
    const keypair = nacl.sign.keyPair();
    const { PublicKey } = await import("@solana/web3.js");
    const b58 = new PublicKey(keypair.publicKey).toBase58();
    const challenge = await issueChallenge(member.id, "solana", b58);
    expect(challenge.message).toContain(b58);
    const signature = Buffer.from(nacl.sign.detached(Buffer.from(challenge.message, "utf8"), keypair.secretKey)).toString("base64");
    const wallet = await verifyChallenge(member.id, "solana", signature);
    expect(wallet.address).toBe(b58);
    // Nonce is single-use: replay fails.
    await expect(verifyChallenge(member.id, "solana", signature)).rejects.toThrow(/No outstanding challenge/);
    await unlinkWallet(member.id, wallet.id);
    const revoked = await db.walletAccount.findUniqueOrThrow({ where: { id: wallet.id } });
    expect(revoked.revokedAt).not.toBeNull();
  });

  it("allows only one concurrent verification of a single challenge", async () => {
    const member = await seedMember("sol-race@test.example");
    const keypair = nacl.sign.keyPair();
    const { PublicKey } = await import("@solana/web3.js");
    const address = new PublicKey(keypair.publicKey).toBase58();
    const challenge = await issueChallenge(member.id, "solana", address);
    const signature = Buffer.from(nacl.sign.detached(Buffer.from(challenge.message, "utf8"), keypair.secretKey)).toString("base64");

    const results = await Promise.allSettled([
      verifyChallenge(member.id, "solana", signature),
      verifyChallenge(member.id, "solana", signature),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((result) => result.status === "rejected") as PromiseRejectedResult;
    expect(rejected.reason).toMatchObject({ message: expect.stringMatching(/No outstanding challenge/) });
    expect(await db.walletAccount.count({ where: { network: "solana", address } })).toBe(1);
  });

  it("rejects Solana signatures from the wrong key", async () => {
    const member = await seedMember("sol-wrong@test.example");
    const keypair = nacl.sign.keyPair();
    const other = nacl.sign.keyPair();
    const { PublicKey } = await import("@solana/web3.js");
    const challenge = await issueChallenge(member.id, "solana", new PublicKey(keypair.publicKey).toBase58());
    const bad = Buffer.from(nacl.sign.detached(Buffer.from(challenge.message, "utf8"), other.secretKey)).toString("base64");
    await expect(verifyChallenge(member.id, "solana", bad)).rejects.toThrow(/does not match/);
  });

  it("rejects expired challenges", async () => {
    const member = await seedMember("sol-expired@test.example");
    const keypair = nacl.sign.keyPair();
    const { PublicKey } = await import("@solana/web3.js");
    const challenge = await issueChallenge(member.id, "solana", new PublicKey(keypair.publicKey).toBase58());
    await db.walletChallenge.update({ where: { id: challenge.challengeId }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const signature = Buffer.from(nacl.sign.detached(Buffer.from(challenge.message, "utf8"), keypair.secretKey)).toString("base64");
    await expect(verifyChallenge(member.id, "solana", signature)).rejects.toThrow(/expired/);
  });

  it("links an Ethereum wallet after a valid SIWE signature", async () => {
    const member = await seedMember("eth-wallet@test.example");
    const account = privateKeyToAccount(generatePrivateKey());
    const challenge = await issueChallenge(member.id, "ethereum", account.address);
    expect(challenge.message).toContain("Sign in to TAVYRA");
    const signature = await account.signMessage({ message: challenge.message });
    const wallet = await verifyChallenge(member.id, "ethereum", signature);
    expect(wallet.address.toLowerCase()).toBe(account.address.toLowerCase());
  });

  it("rejects Ethereum signatures for a different address", async () => {
    const member = await seedMember("eth-wrong@test.example");
    const account = privateKeyToAccount(generatePrivateKey());
    const other = privateKeyToAccount(generatePrivateKey());
    const challenge = await issueChallenge(member.id, "ethereum", account.address);
    const signature = await other.signMessage({ message: challenge.message });
    await expect(verifyChallenge(member.id, "ethereum", signature)).rejects.toThrow(/does not match/);
  });
});
