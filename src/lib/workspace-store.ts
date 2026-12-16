"use client";
/**
 * Relay Workspace client — typed access to the case workflow APIs.
 * Errors are surfaced as readable messages (never raw stacks).
 */

export interface SlaInfo {
  state: "on_track" | "due_soon" | "overdue" | "met" | "breached";
  remainingMinutes: number | null;
}

export interface WorkspaceCase {
  id: string;
  ref: string;
  ownerId: string;
  title: string;
  category: string;
  location: string;
  channel: string;
  description?: string | null;
  privacyProtected: boolean;
  checksum?: string | null;
  riskScore: number;
  duplicateOfRef?: string | null;
  duplicateScore?: number | null;
  assignedToId?: string | null;
  assignedTeam?: string | null;
  dueAt?: string | null;
  archivedAt?: string | null;
  escalatedAt?: string | null;
  reopenedCount?: number;
  severityOverride?: string | null;
  language?: string | null;
  sentiment?: string | null;
  suggestedCategory?: string | null;
  categoryConfidence?: number | null;
  resolutionOutcome?: string | null;
  resolutionEvidenceRef?: string | null;
  stage: string;
  status: string;
  priority: string;
  proposal?: string | null;
  approvalStatus?: string | null;
  approvedBy?: string | null;
  approvedAt?: string | null;
  executedAt?: string | null;
  resolution?: string | null;
  createdAt: string;
  updatedAt: string;
  owner?: { id: string; name: string; org?: string | null } | null;
  tags?: Array<{ id?: string; tag: string; createdAt?: string }>;
  events?: Array<{
    id?: string; sequence?: number | null; actor: string; action: string; detail?: string | null;
    tool?: string | null; hash?: string | null; previousHash?: string | null; createdAt: string;
  }>;
  comments?: Array<{ id: string; authorId?: string; authorName: string; body: string; visibility: string; createdAt: string }>;
  evidence?: Array<{ id: string; label: string; kind: string; url?: string | null; sha256?: string | null; status: string; addedBy?: string; createdAt: string }>;
  links?: Array<{ id: string; relation: string; linkedCaseId?: string; linkedCase?: { id: string; ref: string; title: string; status?: string; stage?: string } | null; createdAt?: string }>;
  feedback?: Array<{ id: string; rating: number; comment?: string | null; createdAt: string }>;
  receipt?: { id?: string; adapter: string; externalRef: string; status: string; detail: string; createdAt?: string } | null;
  sla?: SlaInfo;
  checksumValid?: boolean | null;
}

export interface TriageResponse {
  cases: WorkspaceCase[];
  summary: {
    total: number;
    byStage: Record<string, number>;
    byPriority: Record<string, number>;
    bySla: Record<string, number>;
    unassigned: number;
  };
  generatedAt: string;
}

export interface CaseDetailResponse {
  case: WorkspaceCase;
  sla: SlaInfo;
  policyDecisions?: Array<{ action: string; allowed: boolean; requiresApproval: boolean; policyId: string | null; reason: string }>;
}

export interface NotificationResponse {
  notifications: Array<{ id: string; kind: string; severity: "critical" | "warning" | "info"; title: string; body: string; caseId: string; caseRef: string; createdAt: string }>;
  counts: { critical: number; warning: number; info: number };
}

export interface ActivityResponse {
  activity: Array<{ id: string; actor: string; action: string; detail: string | null; tool: string | null; createdAt: string; case?: { id: string; ref: string; title: string; stage?: string; priority?: string } }>;
}

export interface AdvancedAnalytics {
  totals: { cases: number; open: number; resolved: number; archived: number; escalated: number; reopened: number; duplicates: number; unassigned: number };
  byStage: Record<string, number>;
  byPriority: Record<string, number>;
  byCategory: Array<{ category: string; count: number }>;
  byTag: Array<{ tag: string; count: number }>;
  byLanguage: Array<{ language: string; count: number }>;
  bySentiment: Array<{ sentiment: string; count: number }>;
  byAssignee: Array<{ assignee: string; count: number }>;
  aging: Array<{ label: string; count: number }>;
  daily: Array<{ date: string; created: number; resolved: number }>;
  sla: { on_track: number; due_soon: number; overdue: number; met: number; breached: number; complianceRate: number | null };
  feedback: { count: number; average: number | null; distribution: Record<string, number> };
  priorityMatrix: Array<{ category: string; routine: number; elevated: number; critical: number }>;
  resolutionOutcomes: Array<{ outcome: string; count: number }>;
}

export interface PolicySandboxResponse {
  decision: { action: string; allowed: boolean; requiresApproval: boolean; policyId: string | null; policyName: string | null; risk: string | null; reason: string };
  simulated: boolean;
}

export interface PreferencesResponse {
  preferences: { notifyOnResolution: boolean; notifyOnComment: boolean; language: string; timezone: string; syntheticDemo?: boolean };
}

export interface SearchResponse {
  cases: Array<{ id: string; ref: string; title: string; category: string; priority: string; stage: string; status: string; location: string; createdAt: string; tags: Array<{ tag: string }> }>;
  comments: Array<{ id: string; caseId: string; authorName: string; body: string; visibility: string; createdAt: string; case: { ref: string; title: string } }>;
  policies: Array<{ id: string; name: string; scope: string; risk: string; requiresApproval: boolean }>;
  counts: { cases: number; comments: number; policies: number };
}

async function parse<T>(response: Response, fallback: string): Promise<T> {
  const payload = await response.json().catch(() => null) as (T & { error?: string; problem?: { detail?: string } }) | null;
  if (!response.ok || !payload) {
    throw new Error(payload?.problem?.detail ?? payload?.error ?? fallback);
  }
  return payload;
}

export function dossierUrl(id: string, format: "html" | "md" | "json" = "html"): string {
  return `/api/cases/${encodeURIComponent(id)}/dossier?format=${format}`;
}

export function caseExportUrl(format: "csv" | "json", filters: { q?: string; stage?: string; priority?: string; archived?: string } = {}): string {
  const params = new URLSearchParams({ format });
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  return `/api/cases/export?${params.toString()}`;
}

export async function listTriage(params: { stage?: string; priority?: string; assigned?: string; archived?: string } = {}): Promise<TriageResponse> {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) qs.set(key, value);
  const response = await fetch(`/api/cases/triage${qs.toString() ? `?${qs.toString()}` : ""}`, { cache: "no-store" });
  return parse<TriageResponse>(response, "The triage queue is unavailable.");
}

export async function getCaseDetail(id: string): Promise<CaseDetailResponse> {
  const response = await fetch(`/api/cases/${encodeURIComponent(id)}`, { cache: "no-store" });
  return parse<CaseDetailResponse>(response, "The case detail is unavailable.");
}

export async function patchCase(id: string, body: Record<string, unknown>): Promise<CaseDetailResponse> {
  const response = await fetch(`/api/cases/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  return parse<CaseDetailResponse>(response, "The case update could not be completed.");
}

export async function addCaseComment(id: string, body: string, visibility?: "participants" | "staff") {
  try {
    const response = await fetch(`/api/cases/${encodeURIComponent(id)}/comments`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ body, ...(visibility ? { visibility } : {}) }),
    });
    return parse<{ comment: NonNullable<WorkspaceCase["comments"]>[number] }>(response, "Comment could not be saved.");
  } catch (error) {
    throw error;
  }
}

export async function addCaseEvidence(id: string, input: { label: string; kind: string; url?: string; sha256?: string }) {
  const response = await fetch(`/api/cases/${encodeURIComponent(id)}/evidence`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  return parse<{ evidence: NonNullable<WorkspaceCase["evidence"]>[number] }>(response, "Evidence could not be saved.");
}

export async function linkCase(id: string, linkedRef: string, relation: "related" | "duplicate" | "blocks") {
  const response = await fetch(`/api/cases/${encodeURIComponent(id)}/links`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ linkedRef, relation }),
  });
  return parse<{ link: unknown; case: WorkspaceCase }>(response, "Case link could not be saved.");
}

export async function submitCaseFeedback(id: string, rating: number, comment: string) {
  const response = await fetch(`/api/cases/${encodeURIComponent(id)}/feedback`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ rating, comment }),
  });
  return parse<{ feedback: NonNullable<WorkspaceCase["feedback"]>[number] }>(response, "Feedback could not be saved.");
}

export async function verifyCaseIntegrity(id: string) {
  const response = await fetch(`/api/cases/${encodeURIComponent(id)}/integrity`, { cache: "no-store" });
  return parse<{
    caseId: string; ref: string;
    eventChain: { valid: boolean; brokenSequence: number | null; eventCount: number; expectedEventCount: number; latestHash: string | null };
    checksum: { stored: string | null; valid: boolean | null };
  }>(response, "Integrity verification is unavailable.");
}

export async function notifyReporter(id: string) {
  const response = await fetch(`/api/cases/${encodeURIComponent(id)}/notify`, { method: "POST" });
  return parse<{ sent: boolean; providerId: string }>(response, "Notification could not be sent.");
}

export async function listNotifications(): Promise<NotificationResponse> {
  const response = await fetch("/api/notifications", { cache: "no-store" });
  return parse<NotificationResponse>(response, "Notifications are unavailable.");
}

export async function listActivity(): Promise<ActivityResponse> {
  const response = await fetch("/api/activity?limit=30", { cache: "no-store" });
  return parse<ActivityResponse>(response, "Activity is unavailable.");
}

export async function searchWorkspace(q: string): Promise<SearchResponse> {
  const response = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { cache: "no-store" });
  return parse<SearchResponse>(response, "Search is unavailable.");
}

export async function getAdvancedAnalytics(): Promise<AdvancedAnalytics> {
  const response = await fetch("/api/analytics/advanced", { cache: "no-store" });
  return parse<AdvancedAnalytics>(response, "Advanced analytics are unavailable.");
}

export async function simulatePolicy(action: string): Promise<PolicySandboxResponse> {
  const response = await fetch("/api/governance/policies", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action }),
  });
  return parse<PolicySandboxResponse>(response, "Policy simulation failed.");
}

export async function bulkCaseAction(body: Record<string, unknown>) {
  const response = await fetch("/api/cases/bulk", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return parse<{ updated: number; caseIds: string[]; skipped: string[] }>(response, "Bulk action could not be completed.");
}

export async function listSavedViews() {
  const response = await fetch("/api/saved-views", { cache: "no-store" });
  return parse<{ views: Array<{ id: string; name: string; filterJson: string; createdAt: string }> }>(response, "Saved views are unavailable.");
}

export async function saveView(name: string, filter: Record<string, unknown>) {
  const response = await fetch("/api/saved-views", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name, filter }),
  });
  return parse<{ view: { id: string; name: string } }>(response, "Saved view could not be saved.");
}

export async function deleteView(id: string) {
  const response = await fetch(`/api/saved-views?id=${encodeURIComponent(id)}`, { method: "DELETE" });
  return parse<{ deleted: number }>(response, "Saved view could not be deleted.");
}

export async function getPreferences(): Promise<PreferencesResponse> {
  const response = await fetch("/api/account/preferences", { cache: "no-store" });
  return parse<PreferencesResponse>(response, "Preferences are unavailable.");
}

export async function updatePreferences(prefs: Partial<{ notifyOnResolution: boolean; notifyOnComment: boolean; language: string; timezone: string }>): Promise<PreferencesResponse> {
  const response = await fetch("/api/account/preferences", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(prefs),
  });
  return parse<PreferencesResponse>(response, "Preferences could not be updated.");
}

export async function previewIntake(input: { title: string; category: string; location: string; channel: string; description: string; privacyProtected: boolean }) {
  const response = await fetch("/api/cases/preview", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  return parse<{
    preview: {
      riskScore: number; priority: string; reasons: string[]; script: string;
      riskBreakdown: Array<{ reason: string; weight: number }>;
      language: { code: string; label: string; confidence: number };
      sentiment: { label: string; score: number; signals: string[] };
      suggestedCategory: { category: string; confidence: number; alternatives: string[] };
      redactionBreakdown: { email: number; phone: number; identifier: number; total: number };
      duplicateMatches: Array<{ ref: string; title: string; similarity: number }>;
      clarificationQuestions: string[];
    };
  }>(response, "Preview failed.");
}
