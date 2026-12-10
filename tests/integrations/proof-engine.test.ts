import { describe, expect, it } from "vitest";
import {
  buildLayers,
  canonicalize,
  fromHex,
  getProof,
  hashLeaf,
  hashNode,
  PROOF_KINDS,
  toHex,
  treeRoot,
  verifyProof,
} from "../../blockchain/shared/proof-engine";

/**
 * Cross-language golden vectors. The Solidity and Rust implementations must
 * reproduce every constant below byte-for-byte.
 */
const VECTORS = {
  canonical: [
    '{"kind":"CaseSubmitted","ref":"TAV-2026-0419","schema":"1.0.0"}',
    '{"by":"VERA","kind":"EvidenceVerified","ref":"TAV-2026-0419","schema":"1.0.0"}',
    '{"by":"cmd-7","kind":"ActionApproved","ref":"TAV-2026-0419","schema":"1.0.0"}',
  ],
  salts: [
    "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f",
    "ffeeddccbbaa99887766554433221100ffeeddccbbaa99887766554433221100",
    "5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a",
  ],
  leaves: [
    "9ba572933c69344b2d83fc9c829142d9c26294990f7f64259e187ab0fcdad419",
    "9b4700c9c5fd930ad5038a544a02ae54b104199389e92f81d17140b5f6fde279",
    "e2cf6b63d50cb135e484059e095e329ba442bd0610538f11b8d9218fab33fcd5",
  ],
  root: "a75fee2d71537b0c34dea7822e201a715e70f246a6404f1f28273afee1299ca2",
  proof0: [
    { sibling: "9b4700c9c5fd930ad5038a544a02ae54b104199389e92f81d17140b5f6fde279", siblingIsLeft: false },
    { sibling: "e769a2a808e5588d3f5c936c1919b32f09ca2c6e9059b7b9574308a711b731b2", siblingIsLeft: false },
  ],
  proof2: [
    { sibling: "e2cf6b63d50cb135e484059e095e329ba442bd0610538f11b8d9218fab33fcd5", siblingIsLeft: false },
    { sibling: "a227869441519403d077c539f238025360cb8e3a4e7082f6efe960bf1d2d5faa", siblingIsLeft: true },
  ],
};

const PAYLOADS = [
  { kind: "CaseSubmitted", ref: "TAV-2026-0419", schema: "1.0.0" },
  { kind: "EvidenceVerified", ref: "TAV-2026-0419", by: "VERA", schema: "1.0.0" },
  { kind: "ActionApproved", ref: "TAV-2026-0419", by: "cmd-7", schema: "1.0.0" },
];

describe("proof engine golden vectors", () => {
  it("canonicalizes with sorted keys and no whitespace", () => {
    expect(PAYLOADS.map((p) => canonicalize(p))).toEqual(VECTORS.canonical);
  });

  it("covers all eleven versioned proof kinds", () => {
    expect(PROOF_KINDS).toHaveLength(11);
  });

  it("reproduces the salted leaf commitments", () => {
    PAYLOADS.forEach((payload, i) => {
      expect(toHex(hashLeaf("1.0.0", fromHex(VECTORS.salts[i]), VECTORS.canonical[i]))).toBe(VECTORS.leaves[i]);
    });
  });

  it("reproduces the Merkle root", () => {
    const layers = buildLayers(VECTORS.leaves.map(fromHex));
    expect(toHex(treeRoot(layers))).toBe(VECTORS.root);
  });

  it("reproduces inclusion proofs with orientation", () => {
    const layers = buildLayers(VECTORS.leaves.map(fromHex));
    expect(getProof(layers, 0)).toEqual(VECTORS.proof0);
    expect(getProof(layers, 2)).toEqual(VECTORS.proof2);
  });

  it("verifies proofs and rejects tampering", () => {
    expect(verifyProof(VECTORS.leaves[0], VECTORS.proof0, VECTORS.root)).toBe(true);
    expect(verifyProof(VECTORS.leaves[2], VECTORS.proof2, VECTORS.root)).toBe(true);
    const tampered = VECTORS.proof0.map((step, i) => (i === 0 ? { ...step, siblingIsLeft: true } : step));
    expect(verifyProof(VECTORS.leaves[0], tampered, VECTORS.root)).toBe(false);
    expect(verifyProof(VECTORS.leaves[1], VECTORS.proof0, VECTORS.root)).toBe(false);
  });

  it("domain-separates leaves from internal nodes", () => {
    const leaf = hashLeaf("1.0.0", fromHex(VECTORS.salts[0]), VECTORS.canonical[0]);
    const node = hashNode(fromHex(VECTORS.leaves[0]), fromHex(VECTORS.leaves[1]));
    expect(toHex(leaf)).not.toBe(toHex(node));
  });

  it("rejects bad salts, bad children and empty trees", () => {
    expect(() => hashLeaf("1.0.0", fromHex("00"), "{}")).toThrow(/32 bytes/);
    expect(() => hashNode(fromHex("00"), fromHex(VECTORS.leaves[1]))).toThrow(/32-byte/);
    expect(() => buildLayers([])).toThrow(/no leaves/);
    expect(() => getProof(buildLayers(VECTORS.leaves.map(fromHex)), 9)).toThrow(/out of range/);
  });
});
