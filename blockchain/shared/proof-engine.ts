import { createHash, randomBytes } from "node:crypto";

/**
 * TAVYRA Proof Relay — shared cryptographic engine (TypeScript side).
 *
 * The SAME construction must hold in Solidity and Rust:
 * - RFC 8785 JSON Canonicalization Scheme for payloads.
 * - leaf = SHA256(0x00 || schema_version || salt || canonical_payload)
 * - parent = SHA256(0x01 || left || right)
 * - Odd layers duplicate the last node.
 * - Proofs carry orientation (sibling-is-left).
 *
 * Privacy: salts are random per leaf, stored encrypted off-chain. Only
 * opaque batch ids and roots ever touch a chain — never names, contacts,
 * coordinates, contents or credentials.
 */

export const PROOF_SCHEMA_VERSION = "1.0.0";

/** Versioned proof payload kinds. */
export const PROOF_KINDS = [
  "CaseSubmitted",
  "EvidenceAttached",
  "EvidenceVerified",
  "IncidentCorrelated",
  "JurisdictionResolved",
  "ActionProposed",
  "ActionApproved",
  "ActionExecuted",
  "ResolutionSubmitted",
  "ResolutionVerified",
  "CaseClosed",
] as const;

export type ProofKind = (typeof PROOF_KINDS)[number];

/* ------------------------- RFC 8785 canonicalization ------------------------ */

function escapeString(value: string): string {
  let out = '"';
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code === 0x22) out += '\\"';
    else if (code === 0x5c) out += "\\\\";
    else if (code === 0x08) out += "\\b";
    else if (code === 0x0c) out += "\\f";
    else if (code === 0x0a) out += "\\n";
    else if (code === 0x0d) out += "\\r";
    else if (code === 0x09) out += "\\t";
    else if (code < 0x20) out += `\\u${code.toString(16).padStart(4, "0")}`;
    else out += value[i];
  }
  return `${out}"`;
}

function canonicalNumber(value: number): string {
  if (!Number.isFinite(value)) throw new Error("Non-finite numbers cannot be canonicalized");
  if (Number.isInteger(value) && Math.abs(value) < 1e21) return String(value);
  // Shortest round-trip representation (ES Number::toString semantics).
  let text = String(value);
  if (/e/i.test(text)) {
    const [mantissa, exponent] = text.toLowerCase().split("e");
    const exponentValue = Number.parseInt(exponent, 10);
    text = `${mantissa}e${exponentValue >= 0 ? "+" : ""}${exponentValue}`;
  }
  return text;
}

function compareUtf16(a: string, b: string): number {
  const length = Math.min(a.length, b.length);
  for (let i = 0; i < length; i++) {
    const diff = a.charCodeAt(i) - b.charCodeAt(i);
    if (diff !== 0) return diff;
  }
  return a.length - b.length;
}

/** RFC 8785 JSON canonical form. Throws on undefined, functions, symbols, BigInt, non-finite numbers. */
export function canonicalize(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") return canonicalNumber(value);
  if (typeof value === "string") return escapeString(value);
  if (Array.isArray(value)) return `[${value.map((item) => canonicalize(item)).join(",")}]`;
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => compareUtf16(a, b));
    return `{${entries.map(([key, item]) => `${escapeString(key)}:${canonicalize(item)}`).join(",")}}`;
  }
  throw new Error(`Uncanonicalizable value of type ${typeof value}`);
}

/* --------------------------------- hashing ---------------------------------- */

export function sha256Hex(data: Uint8Array | string): string {
  return createHash("sha256").update(data).digest("hex");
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

const DOMAIN_LEAF = new Uint8Array([0x00]);
const DOMAIN_NODE = new Uint8Array([0x01]);

/** leaf = SHA256(0x00 || schema_version || salt || canonical_payload). Salt must be 32 bytes. */
export function hashLeaf(schemaVersion: string, salt: Uint8Array, canonicalPayload: string): Uint8Array {
  if (salt.length !== 32) throw new Error("Leaf salt must be exactly 32 bytes");
  const versionBytes = Buffer.from(schemaVersion, "utf8");
  const payloadBytes = Buffer.from(canonicalPayload, "utf8");
  return createHash("sha256").update(concat(DOMAIN_LEAF, versionBytes, salt, payloadBytes)).digest();
}

/** parent = SHA256(0x01 || left || right). */
export function hashNode(left: Uint8Array, right: Uint8Array): Uint8Array {
  if (left.length !== 32 || right.length !== 32) throw new Error("Node children must be 32-byte hashes");
  return createHash("sha256").update(concat(DOMAIN_NODE, left, right)).digest();
}

export function randomSalt(): Uint8Array {
  return randomBytes(32);
}

/* ------------------------------ Merkle tree --------------------------------- */

export interface MerkleProofStep {
  sibling: string;
  siblingIsLeft: boolean;
}

/** Build layers[0] = leaves … layers[last] = [root]. Odd layers duplicate the last node. */
export function buildLayers(leaves: Uint8Array[]): Uint8Array[][] {
  if (leaves.length === 0) throw new Error("Cannot build a tree with no leaves");
  const layers: Uint8Array[][] = [leaves];
  while (layers[layers.length - 1].length > 1) {
    const previous = layers[layers.length - 1];
    const next: Uint8Array[] = [];
    for (let i = 0; i < previous.length; i += 2) {
      const left = previous[i];
      const right = i + 1 < previous.length ? previous[i + 1] : previous[i];
      next.push(hashNode(left, right));
    }
    layers.push(next);
  }
  return layers;
}

export function treeRoot(layers: Uint8Array[][]): Uint8Array {
  return layers[layers.length - 1][0];
}

export function getProof(layers: Uint8Array[][], index: number): MerkleProofStep[] {
  if (index < 0 || index >= layers[0].length) throw new Error("Leaf index out of range");
  const proof: MerkleProofStep[] = [];
  let current = index;
  for (let depth = 0; depth < layers.length - 1; depth++) {
    const layer = layers[depth];
    const siblingIndex = current % 2 === 0 ? current + 1 : current - 1;
    const actual = siblingIndex < layer.length ? siblingIndex : current;
    proof.push({
      sibling: Buffer.from(layer[actual]).toString("hex"),
      siblingIsLeft: actual < current,
    });
    current = Math.floor(current / 2);
  }
  return proof;
}

export function verifyProof(leafHex: string, proof: MerkleProofStep[], rootHex: string): boolean {
  let current = Buffer.from(leafHex, "hex");
  for (const step of proof) {
    const sibling = Buffer.from(step.sibling, "hex");
    current = Buffer.from(step.siblingIsLeft ? hashNode(sibling, current) : hashNode(current, sibling));
  }
  return Buffer.from(current).toString("hex") === rootHex;
}

export function toHex(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("hex");
}

export function fromHex(hex: string): Uint8Array {
  return new Uint8Array(Buffer.from(hex, "hex"));
}
