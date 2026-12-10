import { createHash } from "node:crypto";

export interface EventDraft {
  actor: string;
  action: string;
  detail?: string | null;
  tool?: string | null;
}

export interface ChainedEvent extends EventDraft {
  caseId: string;
  sequence: number;
  detail: string | null;
  tool: string | null;
  previousHash: string | null;
  hash: string;
  createdAt: Date;
}

export interface StoredEvent {
  caseId: string;
  sequence: number | null;
  actor: string;
  action: string;
  detail: string | null;
  tool: string | null;
  previousHash: string | null;
  hash: string | null;
  createdAt: Date;
}

function eventHash(input: {
  caseId: string;
  sequence: number;
  actor: string;
  action: string;
  detail: string | null;
  tool: string | null;
  createdAt: Date;
  previousHash: string | null;
}): string {
  return createHash("sha256").update(JSON.stringify({
    caseId: input.caseId,
    sequence: input.sequence,
    actor: input.actor,
    action: input.action,
    detail: input.detail,
    tool: input.tool,
    createdAt: input.createdAt.toISOString(),
    previousHash: input.previousHash,
  })).digest("hex");
}

export function chainEvents(caseId: string, drafts: EventDraft[], startSequence = 1): ChainedEvent[] {
  let previousHash: string | null = null;
  const now = Date.now();
  return drafts.map((draft, index) => {
    const event: Omit<ChainedEvent, "hash"> = {
      caseId,
      sequence: startSequence + index,
      actor: draft.actor,
      action: draft.action,
      detail: draft.detail ?? null,
      tool: draft.tool ?? null,
      previousHash,
      createdAt: new Date(now + index),
    };
    previousHash = eventHash(event);
    return { ...event, hash: previousHash };
  });
}

export function appendChainedEvent(caseId: string, sequence: number, previousHash: string | null, draft: EventDraft): ChainedEvent {
  const event: Omit<ChainedEvent, "hash"> = {
    caseId,
    sequence,
    actor: draft.actor,
    action: draft.action,
    detail: draft.detail ?? null,
    tool: draft.tool ?? null,
    previousHash,
    createdAt: new Date(),
  };
  return { ...event, hash: eventHash(event) };
}

export function verifyEventChain(events: StoredEvent[]): { valid: boolean; brokenSequence?: number | null } {
  if (events.length === 0) return { valid: false };
  let previousHash: string | null = null;
  let previousSequence: number | null = null;
  for (const event of events) {
    if (event.sequence === null || (previousSequence !== null && event.sequence <= previousSequence)) {
      return { valid: false, brokenSequence: event.sequence };
    }
    if (event.previousHash !== previousHash) return { valid: false, brokenSequence: event.sequence };
    const expected = eventHash({
      caseId: event.caseId,
      sequence: event.sequence,
      actor: event.actor,
      action: event.action,
      detail: event.detail,
      tool: event.tool,
      createdAt: event.createdAt,
      previousHash: event.previousHash,
    });
    if (!event.hash || event.hash !== expected) return { valid: false, brokenSequence: event.sequence };
    previousHash = event.hash;
    previousSequence = event.sequence;
  }
  return { valid: true };
}
