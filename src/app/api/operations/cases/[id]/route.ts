import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { can } from "@/lib/account-catalog";
import { appendChainedEvent, verifyEventChain, type EventDraft } from "@/lib/case-events";
import { isSameOrigin, readSession } from "@/lib/server-auth";
import { consumeRateLimit } from "@/lib/server-rate-limit";
import { BodyLimitError, readLimitedText } from "@/lib/server-request";
import { readCappedText, safeFetch } from "@/lib/integrations/http-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("propose"), note: z.string().trim().max(1000).optional() }).strict(),
  z.object({ action: z.literal("approve"), note: z.string().trim().max(1000).optional() }).strict(),
  z.object({ action: z.literal("reject"), note: z.string().trim().max(1000).optional() }).strict(),
  z.object({ action: z.literal("execute") }).strict(),
  z.object({ action: z.literal("verify"), resolution: z.string().trim().min(10).max(1000) }).strict(),
]);

type RouteContext = { params: Promise<{ id: string }> };

async function loadCase(id: string) {
  return db.case.findUnique({
    where: { id },
    include: { events: { orderBy: { createdAt: "desc" }, take: 8 }, receipt: true },
  });
}

export async function GET(request: Request, context: RouteContext) {
  const session = readSession(request);
  if (!session) return NextResponse.json({ error: "Sign in to verify this case." }, { status: 401 });
  if (!consumeRateLimit(`operations:verify:${session.accountId}`, 120, 60 * 1000)) {
    return NextResponse.json({ error: "Too many verification requests — try again shortly." }, { status: 429 });
  }
  const { id } = await context.params;
  const caseRecord = await db.case.findUnique({
    where: { id },
    include: { events: { orderBy: { sequence: "asc" } } },
  });
  if (!caseRecord) return NextResponse.json({ error: "Case not found." }, { status: 404 });
  const operator = can(session.role, "ops.view");
  if (!operator && (caseRecord.ownerId !== session.accountId || !can(session.role, "cases.view"))) {
    return NextResponse.json({ error: "You do not have access to this case." }, { status: 403 });
  }
  const result = verifyEventChain(caseRecord.events);
  const latestHash = caseRecord.events.at(-1)?.hash ?? null;
  const valid = result.valid && caseRecord.events.length === caseRecord.eventCount && latestHash === caseRecord.latestEventHash;
  return NextResponse.json({
    caseId: caseRecord.id,
    valid,
    brokenSequence: result.brokenSequence,
    eventCount: caseRecord.events.length,
    expectedEventCount: caseRecord.eventCount,
    latestHash,
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request, context: RouteContext) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-origin actions are not allowed." }, { status: 403 });
  const session = readSession(request);
  if (!session) return NextResponse.json({ error: "Sign in to act on this case." }, { status: 401 });
  if (!can(session.role, "ops.view")) return NextResponse.json({ error: "Your role does not include operations access." }, { status: 403 });

  const { id } = await context.params;
  const action = request.headers.get("content-type")?.split(";")[0]?.trim();
  if (action !== "application/json") return NextResponse.json({ error: "Expected application/json." }, { status: 415 });
  let text: string;
  try {
    text = await readLimitedText(request, 16_384);
  } catch (error) {
    if (error instanceof BodyLimitError) return NextResponse.json({ error: error.message }, { status: 413 });
    return NextResponse.json({ error: "The request body could not be read." }, { status: 400 });
  }

  let raw: unknown;
  try {
    raw = JSON.parse(text) as unknown;
  } catch {
    return NextResponse.json({ error: "Malformed JSON request." }, { status: 400 });
  }
  const parsed = actionSchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid action." }, { status: 422 });
  if (parsed.data.action !== "propose" && !can(session.role, "ops.approve")) {
    return NextResponse.json({ error: "Your role does not include consequential approvals." }, { status: 403 });
  }
  if (!consumeRateLimit(`operations:action:${session.accountId}`, 60, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Action limit reached — wait 10 minutes and try again." }, { status: 429 });
  }

  try {
    const existing = await loadCase(id);
    if (!existing) return NextResponse.json({ error: "Case not found." }, { status: 404 });
    if (parsed.data.action === "execute" && existing.receipt) return NextResponse.json({ case: existing });

    const updated = await db.$transaction(async (tx) => {
      const caseRecord = await tx.case.findUnique({
        where: { id },
        include: { events: { orderBy: { sequence: "desc" }, take: 1 }, receipt: true },
      });
      if (!caseRecord) throw new Error("CASE_NOT_FOUND");

      const changes: Prisma.CaseUpdateInput = {};
      let draft: EventDraft;
      const note = "note" in parsed.data ? parsed.data.note?.trim() : undefined;

      if (parsed.data.action === "propose") {
        if (!["evidence-review", "queued", "normalized", "classified"].includes(caseRecord.stage)) throw new Error("INVALID_TRANSITION");
        const proposal = `Dispatch a ${caseRecord.category.toLowerCase()} response to ${caseRecord.location}. Current priority is ${caseRecord.priority} with risk ${caseRecord.riskScore}/100. Proposed next action: create a simulated field work order for assessment and resolution. Human approval is required before execution.`;
        changes.proposal = proposal;
        changes.stage = "proposed";
        changes.status = "Awaiting approval";
        changes.approvalStatus = "pending";
        draft = { actor: "ORIN", action: "Response proposal drafted", tool: "proposal.create", detail: `${proposal}${note ? ` Operator note: ${note}` : ""}` };
      } else if (parsed.data.action === "approve") {
        if (caseRecord.stage !== "proposed") throw new Error("INVALID_TRANSITION");
        changes.stage = "approved";
        changes.status = "Approved";
        changes.approvalStatus = "approved";
        changes.approvedBy = session.accountId;
        changes.approvedAt = new Date();
        draft = { actor: "JURIS", action: "Proposal approved by operator", tool: "approval.record", detail: `${session.accountId} authorized the simulated action.${note ? ` Note: ${note}` : ""}` };
      } else if (parsed.data.action === "reject") {
        if (caseRecord.stage !== "proposed") throw new Error("INVALID_TRANSITION");
        changes.stage = "evidence-review";
        changes.status = "Changes requested";
        changes.approvalStatus = "rejected";
        draft = { actor: "JURIS", action: "Proposal returned for revision", tool: "approval.record", detail: `${session.accountId} rejected the proposal.${note ? ` Note: ${note}` : ""}` };
      } else if (parsed.data.action === "execute") {
        if (caseRecord.stage !== "approved") throw new Error("INVALID_TRANSITION");
        if (caseRecord.receipt) return existing;
        // Real dispatch when WORKORDER_DISPATCH_URL is configured (signed
        // webhook to the operator's work-order system — see post-transaction
        // delivery below); otherwise the explicit simulation adapter, which
        // proves the governed path without pretending a side effect occurred.
        const viaWebhook = Boolean(process.env.WORKORDER_DISPATCH_URL?.trim());
        const externalRef = viaWebhook
          ? `WH-${Date.now().toString(36).toUpperCase()}`
          : `SIM-${Date.now().toString(36).toUpperCase()}`;
        await tx.actionReceipt.create({
          data: {
            caseId: id,
            adapter: viaWebhook ? "webhook.workorder.v1" : "simulation.workorder.v1",
            externalRef,
            status: "accepted",
            detail: viaWebhook
              ? "Work order accepted for dispatch to the configured endpoint; delivery outcome is recorded on this receipt."
              : "Simulated field work order accepted. No external system was called; this receipt proves the governed action path and durable idempotent state transition.",
          },
        });
        changes.stage = "executed";
        changes.status = "Action executed";
        changes.executedAt = new Date();
        draft = {
          actor: "STEWARD",
          action: viaWebhook ? "Work order queued for dispatch" : "Simulated work order executed",
          tool: "workorder.execute",
          detail: viaWebhook
            ? `Work order ${externalRef} queued for webhook dispatch to the configured endpoint. Delivery is confirmed asynchronously on the receipt.`
            : `Simulation adapter returned accepted receipt ${externalRef}. No external side effect occurred.`,
        };
      } else {
        if (caseRecord.stage !== "executed") throw new Error("INVALID_TRANSITION");
        changes.stage = "resolved";
        changes.status = "Resolved";
        changes.resolution = parsed.data.resolution;
        draft = { actor: "VERA", action: "Resolution verified", tool: "resolution.verify", detail: parsed.data.resolution };
      }

      const eventCounter = await tx.counter.upsert({
        where: { id: "event-sequence" },
        create: { id: "event-sequence", value: 1 },
        update: { value: { increment: 1 } },
        select: { value: true },
      });
      const previousHash = caseRecord.events[0]?.hash ?? null;
      const event = appendChainedEvent(id, eventCounter.value, previousHash, draft);
      return tx.case.update({
        where: { id },
        data: {
          ...changes,
          eventCount: { increment: 1 },
          latestEventHash: event.hash,
          events: {
            create: {
              sequence: eventCounter.value,
              actor: event.actor,
              action: event.action,
              detail: event.detail,
              tool: event.tool,
              previousHash: event.previousHash,
              hash: event.hash,
              createdAt: event.createdAt,
            },
          },
        },
        include: { events: { orderBy: { createdAt: "desc" }, take: 8 }, receipt: true },
      });
    });

    // Post-transaction webhook delivery (never inside the DB transaction):
    // the case is durably executed first, then the signed dispatch is sent
    // through the SSRF-hardened client and its honest outcome — sent or
    // failed — is written back onto the receipt and the integration event
    // log. Payload is intentionally minimal: no report description or
    // reporter data leaves TAVYRA.
    if (parsed.data.action === "execute" && updated.receipt?.adapter === "webhook.workorder.v1") {
      const dispatchUrl = process.env.WORKORDER_DISPATCH_URL?.trim() ?? "";
      const dispatchSecret = process.env.WORKORDER_DISPATCH_SECRET ?? "";
      const payload = {
        event: "workorder.dispatch",
        caseRef: updated.ref,
        caseId: id,
        category: updated.category,
        location: updated.location,
        priority: updated.priority,
        riskScore: updated.riskScore,
        externalRef: updated.receipt.externalRef,
        idempotencyKey: id,
      };
      const body = JSON.stringify(payload);
      const headers: Record<string, string> = {
        "content-type": "application/json",
        "x-tavyra-event": "workorder.dispatch",
      };
      if (dispatchSecret) {
        headers["x-tavyra-signature"] = `sha256=${createHmac("sha256", dispatchSecret).update(body).digest("hex")}`;
      }
      let receiptStatus = "sent";
      let detail: string;
      try {
        const response = await safeFetch(dispatchUrl, { method: "POST", headers, body, timeoutMs: 5_000 });
        await readCappedText(response, 64_000);
        detail = `Endpoint acknowledged dispatch (HTTP ${response.status}) at ${new Date().toISOString()}.`;
      } catch (error) {
        receiptStatus = "failed";
        detail = `Dispatch failed: ${(error instanceof Error ? error.message : "unknown error").slice(0, 220)} — case remains executed locally; retry from Integration Fabric events.`;
      }
      await db.actionReceipt.update({ where: { caseId: id }, data: { status: receiptStatus, detail } });
      await db.integrationEvent.create({
        data: {
          eventId: `evt_workorder_${id}`,
          eventType: receiptStatus === "sent" ? "workorder.dispatched" : "workorder.dispatch_failed",
          source: "tavyra.operations.workorder",
          tenantId: "tavyra-default",
          subject: `case:${updated.ref}`,
          actorType: "agent",
          actorId: "STEWARD",
          dataJson: JSON.stringify({ ...payload, receiptStatus, detail }),
        },
      }).catch(() => undefined);
      const refreshed = await loadCase(id);
      return NextResponse.json({ case: refreshed ?? updated }, { headers: { "Cache-Control": "private, no-store" } });
    }

    return NextResponse.json({ case: updated }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof Error && error.message === "CASE_NOT_FOUND") return NextResponse.json({ error: "Case not found." }, { status: 404 });
    if (error instanceof Error && error.message === "INVALID_TRANSITION") {
      return NextResponse.json({ error: "This action is not valid for the case's current stage." }, { status: 409 });
    }
    console.error("[api/operations/action] failed", { code: error instanceof Error ? error.name : "UnknownError" });
    return NextResponse.json({ error: "The action could not be completed — refresh the case and try again." }, { status: 500 });
  }
}
