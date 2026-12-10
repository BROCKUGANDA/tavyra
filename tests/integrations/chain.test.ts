import "../integrations/setup";
import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  batchProof,
  buildBatch,
  canonicalPayload,
  kindForAction,
  openSalt,
  sealSalt,
} from "@/lib/chain/proof-builder";
import { advanceAnchor } from "@/lib/chain/publisher";
import { chainEnv, publishingGates } from "@/lib/chain/config";
import { verifyProof } from "../../blockchain/shared/proof-engine";

describe("proof batch builder", () => {
  it("maps actions to versioned proof kinds", () => {
    expect(kindForAction("intake.received")).toBe("CaseSubmitted");
    expect(kindForAction("evidence.verified")).toBe("EvidenceVerified");
    expect(kindForAction("proposal.approved by operator")).toBe("ActionApproved");
    expect(kindForAction("something entirely new")).toBe("CaseSubmitted");
  });

  it("canonicalizes payloads without PII", () => {
    const payload = canonicalPayload({ kind: "CaseSubmitted", ref: "TAV-1", at: "2026-11-26T00:00:00Z" });
    expect(payload).toBe('{"at":"2026-11-26T00:00:00Z","kind":"CaseSubmitted","ref":"TAV-1","schema":"1.0.0"}');
  });

  it("seals and opens salts without ever storing plaintext", () => {
    const salt = new Uint8Array(32).fill(7);
    const sealed = sealSalt(salt);
    expect(sealed).not.toContain("0707");
    expect(openSalt(sealed)).toEqual(salt);
  });

  it("builds batches with leaves, sealed salts and queued anchors", async () => {
    const batch = await buildBatch(
      [
        { kind: "CaseSubmitted", ref: "TAV-1", at: "2026-11-26T00:00:00Z" },
        { kind: "ActionApproved", ref: "TAV-1", at: "2026-11-26T01:00:00Z" },
      ],
      "t-chain",
    );
    expect(batch.leafCount).toBe(2);
    const leaves = await db.proofBatchLeaf.findMany({ where: { batchId: batch.id }, orderBy: { leafIndex: "asc" } });
    expect(leaves).toHaveLength(2);
    expect(leaves[0].saltRef).not.toBe("");
    const anchors = await db.chainAnchor.findMany({ where: { batchId: batch.id }, orderBy: { networkKey: "asc" } });
    expect(anchors.map((a) => a.networkKey)).toEqual(["ethereum-mainnet", "solana-mainnet"]);
    expect(anchors.every((a) => a.status === "QUEUED")).toBe(true);

    const { root, proof } = await batchProof(batch.id, 0);
    expect(root).toBe(batch.merkleRoot);
    expect(verifyProof(leaves[0].leafHash, proof, root)).toBe(true);
  });

  it("rejects empty and oversized batches", async () => {
    await expect(buildBatch([], "t-chain")).rejects.toThrow(/no events/);
    const tooMany = Array.from({ length: 51 }, (_, i) => ({ kind: "CaseSubmitted" as const, ref: `TAV-${i}`, at: "2026-11-26T00:00:00Z" }));
    await expect(buildBatch(tooMany, "t-chain")).rejects.toThrow(/50/);
  });
});

describe("publishing gates", () => {
  it("stays closed by default", () => {
    const gates = publishingGates(chainEnv({} as NodeJS.ProcessEnv));
    expect(gates.ok).toBe(false);
    expect(gates.reasons.join(" ")).toMatch(/CHAIN_ANCHOR_ENABLED/);
  });

  it("requires every gate, not just the master switch", () => {
    const gates = publishingGates(chainEnv({ CHAIN_ANCHOR_ENABLED: "true" } as unknown as NodeJS.ProcessEnv));
    expect(gates.ok).toBe(false);
    expect(gates.reasons.length).toBeGreaterThan(1);
  });
});

describe("coordinator dry run", () => {
  it("advances to SIMULATED with an honest receipt and zero spend", async () => {
    const batch = await buildBatch([{ kind: "CaseSubmitted", ref: "TAV-9", at: "2026-11-26T00:00:00Z" }], "t-chain");
    const anchor = await db.chainAnchor.findFirstOrThrow({ where: { batchId: batch.id, networkKey: "solana-mainnet" } });
    const result = await advanceAnchor(anchor.id, "tester");
    expect(result.status).toBe("SIMULATED");
    expect(result.detail).toMatch(/No signature created/);
    const row = await db.chainAnchor.findUniqueOrThrow({ where: { id: anchor.id } });
    expect(row.status).toBe("SIMULATED");
    expect(row.error).toMatch(/SIMULATED ONLY/);
    const fees = await db.chainFeeRecord.findMany({ where: { anchorId: anchor.id } });
    expect(fees).toHaveLength(1);
    expect(fees[0].amountWei).toBe("0");
  });

  it("does not create duplicate receipts when an anchor is advanced again", async () => {
    const batch = await buildBatch([{ kind: "CaseSubmitted", ref: "TAV-10", at: "2026-11-26T00:00:00Z" }], "t-chain");
    const anchor = await db.chainAnchor.findFirstOrThrow({ where: { batchId: batch.id, networkKey: "solana-mainnet" } });

    const first = await advanceAnchor(anchor.id, "tester");
    const second = await advanceAnchor(anchor.id, "tester");

    expect(first.status).toBe("SIMULATED");
    expect(second.status).toBe("SIMULATED");
    expect(await db.chainFeeRecord.count({ where: { anchorId: anchor.id } })).toBe(1);
  });
});
