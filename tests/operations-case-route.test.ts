import "./integrations/setup";
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createSessionToken } from "@/lib/server-auth";
import { appendChainedEvent, verifyEventChain } from "@/lib/case-events";
import { POST } from "../src/app/api/operations/cases/[id]/route";

async function seedProposedCase() {
  const suffix = randomUUID();
  const ownerId = `mbr-${suffix}`;
  const caseId = `case-${suffix}`;
  const counter = await db.counter.findUnique({ where: { id: "event-sequence" } });
  const maxSequence = await db.caseEvent.aggregate({ _max: { sequence: true } });
  const sequence = Math.max(counter?.value ?? 0, maxSequence._max.sequence ?? 0) + 1;
  await db.counter.upsert({
    where: { id: "event-sequence" },
    create: { id: "event-sequence", value: sequence },
    update: { value: sequence },
  });
  await db.member.create({
    data: { id: ownerId, name: "Race Test", email: `${suffix}@test.example`, emailVerifiedAt: new Date() },
  });
  const initialEvent = appendChainedEvent(caseId, sequence, null, {
    actor: "SERA", action: "Signal received", tool: "intake.receive", detail: "synthetic test case",
  });
  await db.case.create({
    data: {
      id: caseId,
      ref: `TAV-RACE-${suffix}`,
      ownerId,
      title: "Concurrent approval test case",
      category: "Flooding",
      location: "Test district",
      channel: "Resident app",
      stage: "proposed",
      status: "Awaiting approval",
      proposal: "Synthetic proposal",
      approvalStatus: "pending",
      eventCount: 1,
      latestEventHash: initialEvent.hash,
      events: {
        create: {
          sequence: initialEvent.sequence,
          actor: initialEvent.actor,
          action: initialEvent.action,
          detail: initialEvent.detail,
          tool: initialEvent.tool,
          previousHash: initialEvent.previousHash,
          hash: initialEvent.hash,
          createdAt: initialEvent.createdAt,
        },
      },
    },
  });
  return { caseId, sequence };
}

function actionRequest(caseId: string, action: "approve" | "reject") {
  const session = createSessionToken(`operator-${randomUUID()}`, "operator", 3600);
  return POST(new Request(`http://localhost/api/operations/cases/${caseId}`, {
    method: "POST",
    headers: {
      cookie: `tvy_session=${session}`,
      origin: "http://localhost",
      "content-type": "application/json",
    },
    body: JSON.stringify({ action }),
  }), { params: Promise.resolve({ id: caseId }) });
}

describe("case action concurrency", () => {
  it("serializes competing approval and rejection without forking the event chain", async () => {
    const { caseId } = await seedProposedCase();
    const results = await Promise.all([
      actionRequest(caseId, "approve"),
      actionRequest(caseId, "reject"),
    ]);

    expect(results.filter((result) => result.status === 200)).toHaveLength(1);
    expect(results.filter((result) => result.status === 409)).toHaveLength(1);
    const events = await db.caseEvent.findMany({ where: { caseId }, orderBy: { sequence: "asc" } });
    expect(events).toHaveLength(2);
    expect(verifyEventChain(events).valid).toBe(true);
  });
});