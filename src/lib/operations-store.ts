import type { RegistryCase } from "./cases-store";

export interface OperationsCase extends RegistryCase {
  owner: { id: string; name: string; org: string | null };
}

export type CaseAction = "propose" | "approve" | "reject" | "execute" | "verify";
export interface ChainVerification {
  caseId: string;
  valid: boolean;
  brokenSequence?: number | null;
  eventCount: number;
  latestHash: string | null;
}

async function readResponse<T>(response: Response, fallback: string): Promise<T> {
  const payload = await response.json().catch(() => null) as (T & { error?: string }) | null;
  if (!response.ok || !payload) throw new Error(payload?.error ?? fallback);
  return payload;
}

export async function listOperationsCases(signal?: AbortSignal): Promise<OperationsCase[]> {
  const response = await fetch("/api/operations/cases", { signal, cache: "no-store" });
  const payload = await readResponse<{ cases: OperationsCase[] }>(response, "The operations registry is unavailable — try again shortly.");
  return payload.cases;
}

export async function actOnCase(caseId: string, action: CaseAction, options: { note?: string; resolution?: string } = {}, signal?: AbortSignal): Promise<RegistryCase> {
  const response = await fetch(`/api/operations/cases/${encodeURIComponent(caseId)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, ...options }),
    signal,
    cache: "no-store",
  });
  const payload = await readResponse<{ case: RegistryCase }>(response, "The action could not be completed — try again shortly.");
  return payload.case;
}

export async function verifyCaseChain(caseId: string, signal?: AbortSignal): Promise<ChainVerification> {
  const response = await fetch(`/api/operations/cases/${encodeURIComponent(caseId)}`, { signal, cache: "no-store" });
  return readResponse(response, "The audit chain could not be verified.");
}
