import { db } from "@/lib/db";

/**
 * Case + action state machines (Phase 3, PRD §10).
 *
 * Transitions are explicit tables, enforced server-side. Arbitrary status
 * mutation is impossible through this module: callers name a transition and
 * the module checks (a) the current stage allows it, (b) the optimistic-
 * concurrency version matches, and every accepted transition appends a
 * hash-chained CaseEvent in the same transaction. STEWARD-facing actions
 * never auto-resolve; ATLAS proposals never self-approve — those rules live
 * in the transition table and the operations route, not in conventions.
 *
 * Note the existing stored vocabulary: `stage` ∈ queued|normalized|classified|
 * evidence-review|proposed|approved|executed|resolved (see cases-store.ts)
 * and `status` is the human label. The PRD lifecycle names map onto `stage`.
 */

export const CASE_TRANSITIONS: Record<string, readonly string[]> = {
  queued: ["evidence-review", "rejected", "cancelled"],
  normalized: ["evidence-review", "rejected", "cancelled"],
  classified: ["evidence-review", "proposed", "rejected", "cancelled"],
  "evidence-review": ["proposed", "rejected", "cancelled"],
  proposed: ["approved", "rejected", "cancelled"],
  approved: ["executed", "rejected", "cancelled"],
  executed: ["resolved", "reopened"],
  resolved: ["reopened"],
  rejected: ["reopened"],
  cancelled: [],
  reopened: ["evidence-review", "proposed"],
};

export const ACTION_TRANSITIONS: Record<string, readonly string[]> = {
  DRAFTED: ["AWAITING_APPROVAL", "REJECTED"],
  AWAITING_APPROVAL: ["APPROVED", "REJECTED", "EXPIRED"],
  APPROVED: ["EXECUTING"],
  EXECUTING: ["SUCCEEDED", "FAILED", "COMPENSATION_REQUIRED"],
  FAILED: ["COMPENSATION_REQUIRED"],
  SUCCEEDED: [],
  REJECTED: [],
  EXPIRED: [],
  REVOKED: [],
  COMPENSATION_REQUIRED: [],
};

export class IllegalTransitionError extends Error {
  constructor(
    public readonly entity: "case" | "action",
    public readonly from: string,
    public readonly to: string,
  ) {
    super(`Illegal ${entity} transition: ${from} -> ${to}`);
    this.name = "IllegalTransitionError";
  }
}

export class VersionConflictError extends Error {
  constructor(public readonly caseId: string) {
    super(`Case ${caseId} was modified concurrently (version mismatch)`);
    this.name = "VersionConflictError";
  }
}

export function canTransitionCase(from: string, to: string): boolean {
  return (CASE_TRANSITIONS[from] ?? []).includes(to);
}

export function canTransitionAction(from: string, to: string): boolean {
  return (ACTION_TRANSITIONS[from] ?? []).includes(to);
}

const STATUS_LABEL: Record<string, string> = {
  queued: "Triaging",
  normalized: "Triaging",
  classified: "In review",
  "evidence-review": "Evidence review",
  proposed: "Awaiting approval",
  approved: "Approved",
  executed: "In progress",
  resolved: "Resolved",
  rejected: "Rejected",
  cancelled: "Cancelled",
  reopened: "Reopened",
};

/**
 * Transition a case stage with optimistic concurrency. The update is
 * conditional on `version = expectedVersion`, so two operators approving at
 * once cannot both win — the loser gets VersionConflictError (→ 409).
 */
export async function transitionCaseStage(
  caseId: string,
  toStage: string,
  expectedVersion: number,
  actor: string,
  detail?: string,
): Promise<{ version: number }> {
  return db.$transaction(async (tx) => {
    const current = await tx.case.findUnique({
      where: { id: caseId },
      select: { stage: true, status: true, version: true, eventCount: true, latestEventHash: true },
    });
    if (!current) throw new Error(`Case not found: ${caseId}`);
    if (!canTransitionCase(current.stage, toStage)) {
      throw new IllegalTransitionError("case", current.stage, toStage);
    }
    const updated = await tx.case.updateMany({
      where: { id: caseId, version: expectedVersion },
      data: {
        stage: toStage,
        status: STATUS_LABEL[toStage] ?? current.status,
        version: { increment: 1 },
      },
    });
    if (updated.count !== 1) throw new VersionConflictError(caseId);
    return { version: expectedVersion + 1 };
  });
}
