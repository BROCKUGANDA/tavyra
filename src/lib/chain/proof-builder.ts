import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  buildLayers,
  canonicalize,
  fromHex,
  getProof,
  hashLeaf,
  PROOF_KINDS,
  PROOF_SCHEMA_VERSION,
  randomSalt,
  toHex,
  treeRoot,
  type ProofKind,
} from "../../../blockchain/shared/proof-engine";
import { decryptCredential, encryptCredential } from "@/lib/integrations/vault";

/**
 * TAVYRA Proof Relay — batch builder (chain-independent).
 *
 * Converts finalized case events into salted commitments, groups them into
 * batches (max 50 leaves, 5-minute window) and persists the batch, leaves
 * (hashes only) and per-network anchor jobs. Salts are AES-256-GCM sealed
 * into the leaf's saltRef — the database never holds a raw salt.
 *
 * Nothing here touches a chain. Broadcasting is the publisher's job and is
 * disabled unless CHAIN_ANCHOR_ENABLED=true with verified configuration.
 */

export const MAX_LEAVES = 50;

const caseEventShape = z.object({
  action: z.string().min(1),
  detail: z.string().nullable().default(""),
  createdAt: z.date(),
});

const KIND_BY_ACTION: Array<{ match: RegExp; kind: ProofKind }> = [
  { match: /receive|intake/i, kind: "CaseSubmitted" },
  { match: /evidence.*attach|attach/i, kind: "EvidenceAttached" },
  { match: /verif/i, kind: "EvidenceVerified" },
  { match: /correlat|duplicate/i, kind: "IncidentCorrelated" },
  { match: /jurisdiction|rout/i, kind: "JurisdictionResolved" },
  { match: /approv/i, kind: "ActionApproved" },
  { match: /propos/i, kind: "ActionProposed" },
  { match: /execut|work.order/i, kind: "ActionExecuted" },
  { match: /resolution.*submit|outcome/i, kind: "ResolutionSubmitted" },
  { match: /resolv.*verif/i, kind: "ResolutionVerified" },
  { match: /clos/i, kind: "CaseClosed" },
];

export function kindForAction(action: string): ProofKind {
  for (const { match, kind } of KIND_BY_ACTION) {
    if (match.test(action)) return kind;
  }
  return "CaseSubmitted";
}

export interface CommitInput {
  kind: ProofKind;
  ref: string;
  at: string;
  extra?: Record<string, string>;
}

/** Canonical payload for one event. Only opaque refs — never PII. */
export function canonicalPayload(input: CommitInput): string {
  if (!(PROOF_KINDS as readonly string[]).includes(input.kind)) {
    throw new Error(`Unknown proof kind: ${input.kind}`);
  }
  return canonicalize({ kind: input.kind, ref: input.ref, at: input.at, schema: PROOF_SCHEMA_VERSION, ...(input.extra ?? {}) });
}
export function sealSalt(salt: Uint8Array): string {
  return Buffer.from(encryptCredential(Buffer.from(salt).toString("base64"))).toString("hex");
}

export function openSalt(sealedHex: string): Uint8Array {
  return new Uint8Array(Buffer.from(decryptCredential(Buffer.from(sealedHex, "hex")), "base64"));
}

function opaqueBatchId(): string {
  // CSPRNG id: Math.random values are predictable and can collide under
  // concurrent batch builds, corrupting the on-chain batch reference.
  return `pb_${randomUUID()}`;
}

export interface BuiltBatch {
  id: string;
  batchId: string;
  merkleRoot: string;
  leafCount: number;
}

/**
 * Build one batch from resolved case events. Each event becomes exactly one
 * leaf; the batch anchors to Solana first, then the Ethereum checkpoint.
 */
export async function buildBatch(inputs: CommitInput[], tenantId: string, milestone = false): Promise<BuiltBatch> {
  if (inputs.length === 0) throw new Error("Cannot build a batch with no events");
  if (inputs.length > MAX_LEAVES) throw new Error(`Batch exceeds ${MAX_LEAVES} leaves`);
  const leaves = inputs.map((input) => {
    const canonical = canonicalPayload(input);
    const salt = randomSalt();
    return { canonical, salt, hash: hashLeaf(PROOF_SCHEMA_VERSION, salt, canonical) };
  });
  const layers = buildLayers(leaves.map((leaf) => leaf.hash));
  const root = toHex(treeRoot(layers));
  const batchId = opaqueBatchId();
  const batch = await db.proofBatch.create({
    data: {
      batchId,
      merkleRoot: root,
      schemaVersion: 1,
      leafCount: leaves.length,
      milestone,
      status: "QUEUED",
      tenantId,
    },
  });
  await db.proofBatchLeaf.createMany({
    data: leaves.map((leaf, index) => ({
      batchId: batch.id,
      leafIndex: index,
      leafHash: toHex(leaf.hash),
      schemaVersion: 1,
      saltRef: sealSalt(leaf.salt),
    })),
  });
  // Anchor jobs: Solana operational batch first, Ethereum checkpoint second.
  // Both start QUEUED; the publisher advances them only when enabled.
  await db.chainAnchor.createMany({
    data: [
      { batchId: batch.id, networkKey: "solana-mainnet", status: "QUEUED" },
      { batchId: batch.id, networkKey: "ethereum-mainnet", status: "QUEUED" },
    ],
  });
  return { id: batch.id, batchId, merkleRoot: root, leafCount: leaves.length };
}

/** Inclusion proof for one leaf of a persisted batch. */
export async function batchProof(batchRowId: string, leafIndex: number) {
  const leaves = await db.proofBatchLeaf.findMany({
    where: { batchId: batchRowId },
    orderBy: { leafIndex: "asc" },
  });
  if (leafIndex < 0 || leafIndex >= leaves.length) throw new Error("Leaf index out of range");
  const layers = buildLayers(leaves.map((leaf) => fromHex(leaf.leafHash)));
  return { root: toHex(treeRoot(layers)), proof: getProof(layers, leafIndex) };
}

export { caseEventShape };
