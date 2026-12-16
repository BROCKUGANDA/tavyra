import type { Prisma } from "@prisma/client";
import { appendChainedEvent, type ChainedEvent, type EventDraft } from "./case-events";

export const caseListInclude = {
  events: { orderBy: { createdAt: "desc" as const }, take: 8 },
  receipt: true,
  tags: { orderBy: { tag: "asc" as const } },
} satisfies Prisma.CaseInclude;

export const caseDetailInclude = {
  events: { orderBy: { sequence: "asc" as const } },
  comments: { orderBy: { createdAt: "desc" as const } },
  tags: { orderBy: { tag: "asc" as const } },
  evidence: { orderBy: { createdAt: "desc" as const } },
  links: {
    include: { linkedCase: { select: { id: true, ref: true, title: true, status: true, stage: true } } },
  },
  feedback: { orderBy: { createdAt: "desc" as const } },
  owner: { select: { id: true, name: true, org: true } },
  receipt: true,
} satisfies Prisma.CaseInclude;

/**
 * Append one hash-chained event and update the case in the same transaction.
 * Shared by the new Relay Workspace routes so every mutation preserves the
 * verifiable event chain and the eventCount/latestEventHash projection.
 */
export async function appendCaseEventTx(
  tx: Prisma.TransactionClient,
  caseId: string,
  draft: EventDraft,
  data: Prisma.CaseUpdateInput = {},
): Promise<ChainedEvent & { updated: Prisma.CaseGetPayload<{ include: typeof caseListInclude }> }> {
  const eventCounter = await tx.counter.upsert({
    where: { id: "event-sequence" },
    create: { id: "event-sequence", value: 1 },
    update: { value: { increment: 1 } },
    select: { value: true },
  });
  const previous = await tx.caseEvent.findFirst({
    where: { caseId },
    orderBy: { sequence: "desc" },
    select: { hash: true },
  });
  const event = appendChainedEvent(caseId, eventCounter.value, previous?.hash ?? null, draft);
  const updated = await tx.case.update({
    where: { id: caseId },
    data: {
      ...data,
      eventCount: { increment: 1 },
      latestEventHash: event.hash,
      events: {
        create: {
          sequence: event.sequence,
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
    include: caseListInclude,
  });
  return { ...event, updated };
}
