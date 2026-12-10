import { z } from "zod";
import { db } from "@/lib/db";
import { BodyLimitError } from "@/lib/server-request";
import { ok, parseUnknownBody, readJsonBody, requirePermission } from "@/lib/integrations/guard";
import { batchProof, buildBatch, type CommitInput } from "@/lib/chain/proof-builder";
import { advanceAnchor } from "@/lib/chain/publisher";
import { verifyProof } from "../../../../../blockchain/shared/proof-engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Proof batches with anchor states. Leaf payloads and salts never leave the server. */
export async function GET(request: Request) {
  const gate = await requirePermission(request, "chain.view");
  if (!gate.ok) return gate.response;
  const batches = await db.proofBatch.findMany({
    where: { tenantId: gate.guard.tenantId },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { anchors: { select: { networkKey: true, status: true, txRef: true, finalized: true, updatedAt: true } }, _count: { select: { leaves: true } } },
  });
  return ok({
    batches: batches.map((b) => ({
      id: b.id,
      batchId: b.batchId,
      merkleRoot: b.merkleRoot,
      schemaVersion: b.schemaVersion,
      leafCount: b.leafCount,
      milestone: b.milestone,
      status: b.status,
      createdAt: b.createdAt.toISOString(),
      anchors: b.anchors,
      leaves: b._count.leaves,
    })),
  });
}

const buildSchema = z.object({
  events: z.array(z.object({
    kind: z.string().min(1),
    ref: z.string().min(1).max(200),
    at: z.string().min(1).max(64),
    extra: z.record(z.string(), z.string()).optional(),
  })).min(1).max(50),
  milestone: z.boolean().default(false),
});

const proofSchema = z.object({ batchRowId: z.string().min(1), leafIndex: z.number().int().min(0) });
const verifySchema = z.object({
  leaf: z.string().regex(/^[0-9a-f]{64}$/),
  proof: z.array(z.object({ sibling: z.string().regex(/^[0-9a-f]{64}$/), siblingIsLeft: z.boolean() })),
  root: z.string().regex(/^[0-9a-f]{64}$/),
});

/**
 * Mutations ride POST with ?action= — some edges filter PUT/PATCH/DELETE.
 * Actions: build | proof | verify | advance.
 */
export async function POST(request: Request) {
  const gate = await requirePermission(request, "chain.view");
  if (!gate.ok) return gate.response;
  const url = new URL(request.url);
  const action = url.searchParams.get("action") ?? "";
  let body: unknown;
  try {
    body = await readJsonBody(request, 65_536);
  } catch (error) {
    return error instanceof BodyLimitError
      ? ok({ error: error.message }, 413)
      : ok({ error: "Malformed JSON request body." }, 400);
  }

  if (action === "verify") {
    const parsedBody = parseUnknownBody(verifySchema, body, 400);
    if (!parsedBody.ok) return parsedBody.response;
    const parsed = parsedBody.data;
    return ok({ valid: verifyProof(parsed.leaf, parsed.proof, parsed.root) });
  }

  if (action === "proof") {
    const parsedBody = parseUnknownBody(proofSchema, body);
    if (!parsedBody.ok) return parsedBody.response;
    const parsed = parsedBody.data;
    const batch = await db.proofBatch.findUnique({ where: { id: parsed.batchRowId } });
    if (!batch || batch.tenantId !== gate.guard.tenantId) return ok({ error: "Batch not found" }, 404);
    const leaves = await db.proofBatchLeaf.findMany({ where: { batchId: parsed.batchRowId }, orderBy: { leafIndex: "asc" }, select: { leafHash: true } });
    if (parsed.leafIndex >= leaves.length) return ok({ error: "Leaf index out of range" }, 400);
    const { root, proof } = await batchProof(parsed.batchRowId, parsed.leafIndex);
    return ok({ batchId: batch.batchId, merkleRoot: root, leaf: leaves[parsed.leafIndex].leafHash, proof });
  }

  if (action === "build" || action === "advance") {
    const manage = await requirePermission(request, "chain.manage");
    if (!manage.ok) return manage.response;
    if (action === "build") {
      const parsedBody = parseUnknownBody(buildSchema, body);
      if (!parsedBody.ok) return parsedBody.response;
      const parsed = parsedBody.data;
      const batch = await buildBatch(parsed.events as CommitInput[], manage.guard.tenantId, parsed.milestone);
      await db.integrationAudit.create({
        data: { tenantId: manage.guard.tenantId, actor: manage.guard.account.id, action: "chain.batch_built", target: batch.id, detail: `${batch.leafCount} leaves` },
      });
      return ok({ batch }, 201);
    }
    const parsedBody = parseUnknownBody(z.object({ anchorId: z.string().min(1) }), body);
    if (!parsedBody.ok) return parsedBody.response;
    const parsed = parsedBody.data;
    const anchor = await db.chainAnchor.findUnique({ where: { id: parsed.anchorId }, include: { batch: { select: { tenantId: true } } } });
    if (!anchor || anchor.batch.tenantId !== manage.guard.tenantId) return ok({ error: "Anchor not found" }, 404);
    try {
      const result = await advanceAnchor(anchor.id, manage.guard.account.id);
      await db.integrationAudit.create({
        data: { tenantId: manage.guard.tenantId, actor: manage.guard.account.id, action: "chain.anchor_advanced", target: anchor.id, detail: result.status },
      });
      return ok({ result });
    } catch (error) {
      return ok({ error: error instanceof Error ? error.message.slice(0, 300) : "advance failed" }, 400);
    }
  }

  return ok({ error: "Unknown action" }, 400);
}
