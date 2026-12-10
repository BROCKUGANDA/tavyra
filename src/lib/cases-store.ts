"use client";
/**
 * TAVYRA case registry client.
 *
 * Typed access to the real backing store behind signal intake. Cases persist
 * per member across sessions and devices-bound-to-account: the intake console
 * files through POST /api/cases and every registry surface reads the same
 * store. Server errors surface as readable messages — never raw stacks.
 */

export interface RegistryCaseEvent {
  id: string;
  sequence: number | null;
  actor: string;
  action: string;
  detail?: string | null;
  tool?: string | null;
  previousHash?: string | null;
  hash: string | null;
  createdAt: string;
}

export interface RegistryReceipt {
  id: string;
  adapter: string;
  externalRef: string;
  status: string;
  detail: string;
  createdAt: string;
}

export interface RegistryCase {
  id: string;
  ref: string;
  ownerId: string;
  title: string;
  category: string;
  location: string;
  channel: string;
  description?: string | null;
  privacyProtected: boolean;
  submissionKey?: string | null;
  checksum?: string | null;
  duplicateOfRef?: string | null;
  stage: "queued" | "normalized" | "classified" | "evidence-review" | "proposed" | "approved" | "executed" | "resolved" | string;
  status: string;
  priority: "routine" | "elevated" | "critical" | string;
  riskScore: number;
  proposal: string | null;
  approvalStatus: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  executedAt: string | null;
  resolution: string | null;
  receipt: RegistryReceipt | null;
  createdAt: string;
  updatedAt: string;
  events: RegistryCaseEvent[];
}

export interface FileCaseInput {
  title: string;
  category: string;
  location: string;
  channel: string;
  description: string;
  privacyProtected: boolean;
}

/** Files a signal through the relay. The server derives ownership from the session cookie. */
export async function fileCase(input: FileCaseInput, idempotencyKey: string, signal?: AbortSignal): Promise<RegistryCase> {
  const res = await fetch("/api/cases", {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": idempotencyKey },
    body: JSON.stringify(input),
    signal,
    cache: "no-store",
  });
  const payload = (await res.json().catch(() => null)) as { case?: RegistryCase; error?: string } | null;
  if (!res.ok || !payload?.case) {
    throw new Error(payload?.error ?? "The relay could not file this case — try again shortly.");
  }
  return payload.case;
}

/** Lists the signed-in member's persisted cases, newest first. */
export async function listMemberCases(signal?: AbortSignal): Promise<RegistryCase[]> {
  const res = await fetch("/api/cases", { signal, cache: "no-store" });
  const payload = (await res.json().catch(() => null)) as { cases?: RegistryCase[]; error?: string } | null;
  if (!res.ok || !payload?.cases) {
    throw new Error(payload?.error ?? "The case registry is unavailable — try again shortly.");
  }
  return payload.cases;
}
