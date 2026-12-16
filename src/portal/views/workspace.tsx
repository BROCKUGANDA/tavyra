"use client";
/**
 * TAVYRA — Relay Workspace.
 *
 * The staff triage cockpit: SLA-enriched queue, bulk actions, case detail
 * (workflow, comments, evidence, links, feedback, intelligence, policy
 * simulation, integrity verification, printable dossier) and live derived
 * notifications/activity/analytics.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { TvBadge, TvButton, TvCard, TvInput, TvSelect, TvTextarea, EmptyState, TvSegmented } from "@tavyra/components/primitives";
import { TvTabs, useToast } from "@tavyra/components/overlays";
import { TavyraIcon } from "@tavyra/icons";
import { useHaptics } from "@tavyra/haptics";
import { useSession } from "@/lib/rbac";
import { ViewFrame } from "@tavyra/layouts/ViewFrame";
import {
  addCaseComment, addCaseEvidence, bulkCaseAction, caseExportUrl, deleteView, dossierUrl, getAdvancedAnalytics,
  getCaseDetail, linkCase, listActivity, listNotifications, listSavedViews, listTriage, notifyReporter, patchCase,
  saveView, searchWorkspace, simulatePolicy, submitCaseFeedback, verifyCaseIntegrity,
  type ActivityResponse, type AdvancedAnalytics, type CaseDetailResponse, type NotificationResponse, type SearchResponse, type TriageResponse,
} from "@/lib/workspace-store";

const SLA_TONE: Record<string, "neutral" | "info" | "warning" | "danger" | "success"> = {
  on_track: "info", due_soon: "warning", overdue: "danger", met: "success", breached: "danger",
};
const PRIORITY_TONE: Record<string, "neutral" | "warning" | "danger"> = { routine: "neutral", elevated: "warning", critical: "danger" };
const STAGE_LABEL: Record<string, string> = {
  queued: "Queued", normalized: "Normalized", classified: "Classified", "evidence-review": "Evidence review",
  proposed: "Proposed", approved: "Approved", executed: "Executed", resolved: "Resolved",
};
const ASSIGNEES = [
  { id: "", label: "Unassigned" },
  { id: "acc-david", label: "David Ssemakula · Operator" },
  { id: "acc-naomi", label: "Naomi Achieng · Analyst" },
  { id: "acc-amara", label: "Amara Okonjo · Commandant" },
  { id: "team:triage", label: "Team · Triage desk" },
  { id: "team:city-works", label: "Team · City Works cell" },
];

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

function slaText(sla?: { state: string; remainingMinutes: number | null } | null): string {
  if (!sla) return "No SLA";
  if (sla.state === "overdue") return `SLA overdue by ${Math.abs(sla.remainingMinutes ?? 0)}m`;
  if (sla.state === "due_soon") return `SLA due in ${Math.max(0, sla.remainingMinutes ?? 0)}m`;
  if (sla.state === "met") return "SLA met";
  if (sla.state === "breached") return "SLA breached";
  return sla.remainingMinutes === null ? "No SLA" : `SLA in ${Math.round(sla.remainingMinutes / 60)}h`;
}

function Stat({ label, value, tone = "neutral" }: { label: string; value: string | number; tone?: "neutral" | "danger" | "warning" | "success" }) {
  return (
    <TvCard elevation="low" padding="p-4">
      <p className="tvy-micro text-ink-3">{label}</p>
      <p className={`tvy-num mt-1 text-[22px] font-semibold ${tone === "danger" ? "text-crit" : tone === "warning" ? "text-warn" : "text-ink"}`}>{value}</p>
    </TvCard>
  );
}

export function RelayWorkspaceView() {
  const { can, user } = useSession();
  const { push } = useToast();
  const { haptic } = useHaptics();
  const isStaff = Boolean(can("ops.view"));
  const isApprover = Boolean(can("ops.approve"));

  const [triage, setTriage] = useState<TriageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({ stage: "", priority: "", assigned: "", archived: "" });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [detail, setDetail] = useState<CaseDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [tab, setTab] = useState("overview");
  const [busy, setBusy] = useState<string | null>(null);

  const [analytics, setAnalytics] = useState<AdvancedAnalytics | null>(null);
  const [notifications, setNotifications] = useState<NotificationResponse | null>(null);
  const [activity, setActivity] = useState<ActivityResponse | null>(null);

  const [searchQ, setSearchQ] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResponse | null>(null);
  const [searching, setSearching] = useState(false);

  const [views, setViews] = useState<Array<{ id: string; name: string; filterJson: string }>>([]);
  const [viewName, setViewName] = useState("");

  const [commentBody, setCommentBody] = useState("");
  const [commentVisibility, setCommentVisibility] = useState<"participants" | "staff">("staff");
  const [evidenceLabel, setEvidenceLabel] = useState("");
  const [evidenceKind, setEvidenceKind] = useState("link");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [linkRef, setLinkRef] = useState("");
  const [linkRelation, setLinkRelation] = useState<"related" | "duplicate" | "blocks">("related");
  const [rating, setRating] = useState("5");
  const [feedbackComment, setFeedbackComment] = useState("");
  const [policyAction, setPolicyAction] = useState("case.assign");
  const [policyResult, setPolicyResult] = useState<string | null>(null);
  const [integrity, setIntegrity] = useState<string | null>(null);

  const [assignValue, setAssignValue] = useState("");
  const [priorityDraft, setPriorityDraft] = useState("routine");
  const [dueDraft, setDueDraft] = useState("");
  const [tagsDraft, setTagsDraft] = useState("");
  const [outcomeDraft, setOutcomeDraft] = useState("resolved_verified");
  const [reasonDraft, setReasonDraft] = useState("");

  const cases = triage?.cases ?? [];
  const selected = detail?.case ?? cases.find((item) => item.id === selectedId) ?? null;

  const loadQueue = useCallback(async (nextFilters = filters) => {
    if (!isStaff) return;
    setLoading(true);
    setError(null);
    try {
      const data = await listTriage({
        ...(nextFilters.stage ? { stage: nextFilters.stage } : {}),
        ...(nextFilters.priority ? { priority: nextFilters.priority } : {}),
        ...(nextFilters.assigned ? { assigned: nextFilters.assigned } : {}),
        ...(nextFilters.archived === "true" ? { archived: "true" } : {}),
      });
      setTriage(data);
      setSelectedIds((current) => current.filter((id) => data.cases.some((item) => item.id === id)));
      setSelectedId((current) => current && data.cases.some((item) => item.id === current) ? current : data.cases[0]?.id ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The triage queue is unavailable.");
    } finally {
      setLoading(false);
    }
  }, [filters, isStaff]);

  const loadDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    try {
      const data = await getCaseDetail(id);
      setDetail(data);
      const item = data.case;
      setAssignValue(item.assignedTeam ? `team:${item.assignedTeam}` : item.assignedToId ?? "");
      setPriorityDraft(item.priority);
      setDueDraft(item.dueAt ? new Date(item.dueAt).toISOString().slice(0, 16) : "");
      setTagsDraft((item.tags ?? []).map((tag) => tag.tag).join(", "));
      setIntegrity(null);
    } catch (cause) {
      push({ title: "Case detail unavailable", body: cause instanceof Error ? cause.message : "Try again shortly.", tone: "danger" });
    } finally {
      setDetailLoading(false);
    }
  }, [push]);

  const loadAux = useCallback(async () => {
    const [notif, act, ana, saved] = await Promise.allSettled([
      listNotifications(), listActivity(), getAdvancedAnalytics(), listSavedViews(),
    ]);
    if (notif.status === "fulfilled") setNotifications(notif.value);
    if (act.status === "fulfilled") setActivity(act.value);
    if (ana.status === "fulfilled") setAnalytics(ana.value);
    if (saved.status === "fulfilled") setViews(saved.value.views);
  }, []);

  useEffect(() => {
    if (!isStaff) return;
    void loadQueue(filters);
  }, [filters, isStaff, loadQueue]);

  useEffect(() => {
    if (!selectedId) { setDetail(null); return; }
    void loadDetail(selectedId);
  }, [selectedId, loadDetail]);

  useEffect(() => { if (isStaff) void loadAux(); }, [isStaff, loadAux]);

  const refreshAll = async () => {
    await loadQueue(filters);
    if (selectedId) await loadDetail(selectedId);
    await loadAux();
  };

  const mutate = async (body: Record<string, unknown>, label: string) => {
    if (!selectedId || busy) return;
    setBusy(label);
    try {
      const data = await patchCase(selectedId, { ...body, ...(reasonDraft.trim() ? { reason: reasonDraft.trim() } : {}) });
      setDetail(data);
      setReasonDraft("");
      haptic("selection");
      push({ title: "Case updated", body: `${data.case.ref} — ${label} recorded on the hash chain.`, tone: "success" });
      await loadQueue(filters);
      await loadAux();
    } catch (cause) {
      push({ title: "Action not completed", body: cause instanceof Error ? cause.message : "Try again shortly.", tone: "danger" });
    } finally {
      setBusy(null);
    }
  };

  const applyAssignee = async () => {
    const body: Record<string, unknown> = assignValue.startsWith("team:")
      ? { action: "assign", assignedTeam: assignValue.slice(5), assignedToId: null }
      : { action: "assign", assignedToId: assignValue || null, assignedTeam: null };
    await mutate(body, "assignment");
  };

  const applyDue = async () => {
    const iso = dueDraft ? new Date(dueDraft).toISOString() : null;
    await mutate({ action: "set_due", dueAt: iso }, "SLA due date");
  };

  const applyTags = async () => {
    await mutate({ action: "tags", tags: tagsDraft.split(",").map((tag) => tag.trim()).filter(Boolean) }, "tags");
  };

  const runBulk = async (action: "assign" | "priority" | "tag" | "archive" | "restore", extra: Record<string, unknown> = {}) => {
    if (!selectedIds.length || busy) return;
    setBusy(`bulk-${action}`);
    try {
      const result = await bulkCaseAction({
        action,
        caseIds: selectedIds,
        ...(reasonDraft.trim() ? { reason: reasonDraft.trim() } : {}),
        ...extra,
      });
      push({ title: "Bulk action applied", body: `${result.updated} case(s) updated${result.skipped.length ? `; ${result.skipped.length} skipped` : ""}.`, tone: "success" });
      setSelectedIds([]);
      await refreshAll();
    } catch (cause) {
      push({ title: "Bulk action failed", body: cause instanceof Error ? cause.message : "Try again shortly.", tone: "danger" });
    } finally {
      setBusy(null);
    }
  };

  const submitComment = async () => {
    if (!selectedId || commentBody.trim().length === 0) return;
    setBusy("comment");
    try {
      await addCaseComment(selectedId, commentBody.trim(), isStaff ? commentVisibility : undefined);
      setCommentBody("");
      haptic("selection");
      push({ title: "Comment added", body: "Comment persisted and recorded as a chained case event.", tone: "success" });
      await loadDetail(selectedId);
    } catch (cause) {
      push({ title: "Comment not saved", body: cause instanceof Error ? cause.message : "Try again shortly.", tone: "danger" });
    } finally { setBusy(null); }
  };

  const submitEvidence = async () => {
    if (!selectedId || evidenceLabel.trim().length < 2) return;
    setBusy("evidence");
    try {
      await addCaseEvidence(selectedId, {
        label: evidenceLabel.trim(),
        kind: evidenceKind,
        ...(evidenceUrl.trim() ? { url: evidenceUrl.trim() } : {}),
      });
      setEvidenceLabel("");
      setEvidenceUrl("");
      push({ title: "Evidence registered", body: "Evidence metadata saved (SHA-256 and URL references only).", tone: "success" });
      await loadDetail(selectedId);
    } catch (cause) {
      push({ title: "Evidence not saved", body: cause instanceof Error ? cause.message : "Try again shortly.", tone: "danger" });
    } finally { setBusy(null); }
  };

  const submitLink = async () => {
    if (!selectedId || linkRef.trim().length < 3) return;
    setBusy("link");
    try {
      await linkCase(selectedId, linkRef.trim(), linkRelation);
      setLinkRef("");
      push({ title: "Case link recorded", body: linkRelation === "duplicate" ? "Duplicate reference linked and recorded on the case." : "Related case link saved.", tone: "success" });
      await loadDetail(selectedId);
    } catch (cause) {
      push({ title: "Link not saved", body: cause instanceof Error ? cause.message : "Try again shortly.", tone: "danger" });
    } finally { setBusy(null); }
  };

  const submitFeedback = async () => {
    if (!selectedId) return;
    setBusy("feedback");
    try {
      await submitCaseFeedback(selectedId, Number(rating), feedbackComment.trim());
      setFeedbackComment("");
      push({ title: "Feedback recorded", body: "Your rating was added to the case record.", tone: "success" });
      await loadDetail(selectedId);
    } catch (cause) {
      push({ title: "Feedback not saved", body: cause instanceof Error ? cause.message : "Try again shortly.", tone: "danger" });
    } finally { setBusy(null); }
  };

  const runSearch = async () => {
    const q = searchQ.trim();
    if (q.length < 2) { setSearchResults(null); return; }
    setSearching(true);
    try {
      setSearchResults(await searchWorkspace(q));
    } catch (cause) {
      push({ title: "Search failed", body: cause instanceof Error ? cause.message : "Try again shortly.", tone: "danger" });
    } finally { setSearching(false); }
  };

  const saveCurrentView = async () => {
    if (!viewName.trim()) return;
    try {
      await saveView(viewName.trim(), filters);
      setViewName("");
      const saved = await listSavedViews();
      setViews(saved.views);
      push({ title: "Saved view created", body: "Filter preset saved to your account.", tone: "success" });
    } catch (cause) {
      push({ title: "View not saved", body: cause instanceof Error ? cause.message : "Try again shortly.", tone: "danger" });
    }
  };

  const removeView = async (id: string) => {
    try {
      await deleteView(id);
      setViews((current) => current.filter((view) => view.id !== id));
      push({ title: "Saved view removed", body: "Filter preset deleted.", tone: "info" });
    } catch (cause) {
      push({ title: "View not deleted", body: cause instanceof Error ? cause.message : "Try again shortly.", tone: "danger" });
    }
  };

  const applyView = (view: { filterJson: string }) => {
    try {
      const parsed = JSON.parse(view.filterJson) as Record<string, string>;
      setFilters({ stage: parsed.stage ?? "", priority: parsed.priority ?? "", assigned: parsed.assigned ?? "", archived: parsed.archived ?? "" });
    } catch { /* ignore malformed saved filter */ }
  };

  const detailTabs = useMemo(() => [
    { id: "overview", label: "Overview" },
    { id: "workflow", label: "Workflow" },
    { id: "collab", label: "Collaboration" },
    { id: "evidence", label: "Evidence & feedback" },
    { id: "intel", label: "Intelligence" },
  ], []);

  if (!isStaff) {
    return (
      <ViewFrame>
        <EmptyState icon="sec-lock" title="Operations access required" body="The Relay Workspace is available to operator, analyst and command roles." />
      </ViewFrame>
    );
  }

  return (
    <ViewFrame>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="tvy-micro text-ink-3">RELAY WORKSPACE · LIVE REGISTRY</p>
          <h1 className="tvy-h2 text-ink">Triage & case operations</h1>
          <p className="tvy-body-s mt-1 max-w-[78ch] text-ink-2">
            SLA-enriched queue, assignments, escalation, evidence metadata, comments, feedback, policy simulation and printable dossiers.
            Every mutation appends a SHA-256-chained event.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <TvButton variant="secondary" size="sm" icon="int-sync" loading={loading} onClick={() => void refreshAll()}>Refresh</TvButton>
          <TvButton variant="secondary" size="sm" icon="evidence-scan" onClick={() => window.open(caseExportUrl("csv", filters), "_blank", "noopener,noreferrer")}>Export CSV</TvButton>
          <TvButton variant="secondary" size="sm" icon="note-inbox" onClick={() => window.open(caseExportUrl("json", filters), "_blank", "noopener,noreferrer")}>Export JSON</TvButton>
        </div>
      </header>

      {error && <p role="alert" className="rounded-[var(--tvy-radius-md)] border border-crit-line bg-crit-bg px-4 py-3 text-[12.5px] text-ink">{error}</p>}

      <section aria-label="Workspace metrics" className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="Cases in queue" value={triage?.summary.total ?? 0} />
        <Stat label="SLA overdue" value={triage?.summary.bySla.overdue ?? 0} tone="danger" />
        <Stat label="SLA due soon" value={triage?.summary.bySla.due_soon ?? 0} tone="warning" />
        <Stat label="Unassigned" value={triage?.summary.unassigned ?? 0} tone="warning" />
        <Stat label="Escalated" value={analytics?.totals.escalated ?? "—"} />
      </section>

      {/* Search + filter toolbar */}
      <TvCard elevation="low" padding="p-4" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex min-w-[240px] flex-1 flex-col gap-1">
            <label htmlFor="tvy-ws-search" className="tvy-label text-ink-2">Global search</label>
            <div className="flex gap-2">
              <TvInput id="tvy-ws-search" value={searchQ} onChange={(event) => setSearchQ(event.target.value)} placeholder="Case ref, title, tag, comment, policy…" onKeyDown={(event) => { if (event.key === "Enter") void runSearch(); }} />
              <TvButton variant="secondary" size="sm" loading={searching} onClick={() => void runSearch()}>Search</TvButton>
              {searchResults && <TvButton variant="ghost" size="sm" onClick={() => { setSearchResults(null); setSearchQ(""); }}>Clear</TvButton>}
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1"><span className="tvy-label text-ink-2">Stage</span>
              <TvSelect value={filters.stage} onChange={(event) => setFilters((current) => ({ ...current, stage: event.target.value }))} aria-label="Filter by stage">
                <option value="">All stages</option>
                {["evidence-review", "proposed", "approved", "executed", "resolved"].map((stage) => <option key={stage} value={stage}>{STAGE_LABEL[stage] ?? stage}</option>)}
              </TvSelect>
            </label>
            <label className="flex flex-col gap-1"><span className="tvy-label text-ink-2">Priority</span>
              <TvSelect value={filters.priority} onChange={(event) => setFilters((current) => ({ ...current, priority: event.target.value }))} aria-label="Filter by priority">
                <option value="">All priorities</option><option value="critical">Critical</option><option value="elevated">Elevated</option><option value="routine">Routine</option>
              </TvSelect>
            </label>
            <label className="flex flex-col gap-1"><span className="tvy-label text-ink-2">Assignment</span>
              <TvSelect value={filters.assigned} onChange={(event) => setFilters((current) => ({ ...current, assigned: event.target.value }))} aria-label="Filter by assignment">
                <option value="">All assignments</option><option value="unassigned">Unassigned</option>
                {ASSIGNEES.filter((assignee) => assignee.id && !assignee.id.startsWith("team:")).map((assignee) => <option key={assignee.id} value={assignee.id}>{assignee.label}</option>)}
              </TvSelect>
            </label>
            <label className="flex items-center gap-2 pb-2 text-[12.5px] text-ink-2">
              <input type="checkbox" checked={filters.archived === "true"} onChange={(event) => setFilters((current) => ({ ...current, archived: event.target.checked ? "true" : "" }))} /> Archived only
            </label>
          </div>
        </div>
        {searchResults && (
          <div className="grid gap-3 border-t border-line-subtle pt-3 lg:grid-cols-3">
            <div>
              <p className="tvy-label text-ink-2">Matching cases ({searchResults.counts.cases})</p>
              {searchResults.cases.length ? searchResults.cases.map((item) => (
                <button key={item.id} type="button" className="mt-1 block w-full rounded border border-line-subtle px-2 py-1.5 text-left text-[12.5px] text-ink hover:bg-workspace" onClick={() => { setSelectedId(item.id); setTab("overview"); }}>
                  <span className="tvy-mono-s">{item.ref}</span> — {item.title}
                </button>
              )) : <p className="tvy-body-s text-ink-3">No matching cases.</p>}
            </div>
            <div>
              <p className="tvy-label text-ink-2">Matching comments ({searchResults.counts.comments})</p>
              {searchResults.comments.length ? searchResults.comments.slice(0, 6).map((item) => (
                <button key={item.id} type="button" className="mt-1 block w-full rounded border border-line-subtle px-2 py-1.5 text-left text-[12.5px] text-ink hover:bg-workspace" onClick={() => { setSelectedId(item.caseId); setTab("collab"); }}>
                  <span className="tvy-mono-s">{item.case.ref}</span> · {item.authorName}: {item.body.slice(0, 80)}
                </button>
              )) : <p className="tvy-body-s text-ink-3">No matching comments.</p>}
            </div>
            <div>
              <p className="tvy-label text-ink-2">Matching policies ({searchResults.counts.policies})</p>
              {searchResults.policies.length ? searchResults.policies.map((policy) => (
                <p key={policy.id} className="mt-1 text-[12.5px] text-ink-2"><span className="tvy-mono-s">{policy.id}</span> · {policy.name}</p>
              )) : <p className="tvy-body-s text-ink-3">No matching policies.</p>}
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 border-t border-line-subtle pt-3">
          <span className="tvy-label text-ink-2">Saved views</span>
          <TvInput aria-label="Saved view name" value={viewName} onChange={(event) => setViewName(event.target.value)} placeholder="View name (e.g. overdue-critical)" className="max-w-[240px]" />
          <TvButton variant="secondary" size="sm" onClick={() => void saveCurrentView()}>Save current filters</TvButton>
          {views.map((view) => (
            <span key={view.id} className="inline-flex items-center gap-1 rounded-full border border-line-subtle px-2 py-1 text-[11px] text-ink-2">
              <button type="button" className="hover:text-accent-text" onClick={() => applyView(view)}>{view.name}</button>
              <button type="button" aria-label={`Delete saved view ${view.name}`} className="text-ink-3 hover:text-crit" onClick={() => void removeView(view.id)}>×</button>
            </span>
          ))}
        </div>
      </TvCard>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.1fr_1fr]">
        {/* Queue */}
        <div className="flex flex-col gap-3">
          {selectedIds.length > 0 && (
            <TvCard elevation="low" padding="p-3" className="flex flex-wrap items-center gap-2">
              <span className="tvy-label text-ink-2">{selectedIds.length} selected</span>
              <TvButton variant="secondary" size="sm" disabled={busy !== null} onClick={() => void runBulk("assign", { assignedToId: "acc-david", assignedTeam: null })}>Assign David</TvButton>
              <TvButton variant="secondary" size="sm" disabled={busy !== null || !isApprover} onClick={() => void runBulk("priority", { priority: "critical" })}>Set critical</TvButton>
              <TvButton variant="secondary" size="sm" disabled={busy !== null} onClick={() => void runBulk("tag", { tags: ["urgent"] })}>Tag urgent</TvButton>
              <TvButton variant="ghost" size="sm" disabled={busy !== null || !isApprover} onClick={() => void runBulk("archive")}>Archive</TvButton>
              <TvButton variant="ghost" size="sm" disabled={busy !== null || !isApprover} onClick={() => void runBulk("restore")}>Restore</TvButton>
            </TvCard>
          )}
          <TvCard elevation="low" padding="p-0" className="overflow-hidden">
            <div className="max-h-[620px] overflow-auto">
              {loading && !triage ? (
                <p className="p-4 text-[12.5px] text-ink-3">Loading triage queue…</p>
              ) : cases.length === 0 ? (
                <EmptyState icon="ops-clipboard" title="No cases match these filters" body="Adjust filters or submit a signal through intake." />
              ) : (
                <table className="w-full border-collapse text-left text-[12.5px]">
                  <caption className="sr-only">Triage queue</caption>
                  <thead className="sticky top-0 bg-workspace text-ink-3">
                    <tr>
                      <th scope="col" className="w-8 p-2"><span className="sr-only">Select</span></th>
                      <th scope="col" className="p-2 font-medium">Case</th>
                      <th scope="col" className="p-2 font-medium">Priority</th>
                      <th scope="col" className="p-2 font-medium">Stage</th>
                      <th scope="col" className="p-2 font-medium">SLA</th>
                      <th scope="col" className="p-2 font-medium">Assignee</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cases.map((item) => (
                      <tr key={item.id} onClick={() => { setSelectedId(item.id); setTab("overview"); }} className={`cursor-pointer border-t border-line-subtle hover:bg-workspace ${selectedId === item.id ? "bg-workspace" : ""}`}>
                        <td className="p-2" onClick={(event) => event.stopPropagation()}>
                          <input type="checkbox" aria-label={`Select ${item.ref}`} checked={selectedIds.includes(item.id)} onChange={(event) => setSelectedIds((current) => event.target.checked ? [...current, item.id] : current.filter((id) => id !== item.id))} />
                        </td>
                        <td className="p-2">
                          <p className="tvy-mono-s text-ink-3">{item.ref}</p>
                          <p className="max-w-[240px] truncate font-medium text-ink" title={item.title}>{item.title}</p>
                          <p className="text-[11px] text-ink-3">{item.category} · {item.location}</p>
                        </td>
                        <td className="p-2"><TvBadge tone={PRIORITY_TONE[item.priority] ?? "neutral"}>{item.priority}</TvBadge></td>
                        <td className="p-2"><TvBadge tone="info">{STAGE_LABEL[item.stage] ?? item.stage}</TvBadge></td>
                        <td className="p-2"><TvBadge tone={SLA_TONE[item.sla?.state ?? "on_track"] ?? "neutral"}>{slaText(item.sla)}</TvBadge></td>
                        <td className="p-2 text-ink-2">{item.assignedToId ?? (item.assignedTeam ? `team:${item.assignedTeam}` : "—")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </TvCard>
        </div>

        {/* Detail */}
        <TvCard elevation="medium" padding="p-5" className="flex min-w-0 flex-col gap-4">
          {!selected ? (
            <EmptyState icon="ops-clipboard" title="Select a case" body="Choose a row from the triage queue to inspect its lifecycle and act." />
          ) : (
            <>
              <header className="flex flex-col gap-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="tvy-mono-s text-ink-3">{selected.ref} · risk {selected.riskScore}/100 · {selected.category}</p>
                    <h2 className="tvy-h4 mt-1 text-ink">{selected.title}</h2>
                    <p className="tvy-body-s mt-1 text-ink-2">{selected.location} · created {formatDate(selected.createdAt)}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <TvBadge tone={PRIORITY_TONE[selected.priority] ?? "neutral"}>{selected.priority}</TvBadge>
                    <TvBadge tone="info">{STAGE_LABEL[selected.stage] ?? selected.stage}</TvBadge>
                    <TvBadge tone={SLA_TONE[detail?.sla.state ?? "on_track"] ?? "neutral"}>{slaText(detail?.sla ?? selected.sla)}</TvBadge>
                    {selected.archivedAt && <TvBadge tone="warning">archived</TvBadge>}
                    {selected.escalatedAt && <TvBadge tone="danger">escalated</TvBadge>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <TvButton variant="ghost" size="sm" icon="note-inbox" onClick={() => window.open(dossierUrl(selected.id, "html"), "_blank", "noopener,noreferrer")}>Printable dossier</TvButton>
                  <TvButton variant="ghost" size="sm" icon="evidence-scan" onClick={() => window.open(dossierUrl(selected.id, "md"), "_blank", "noopener,noreferrer")}>Markdown</TvButton>
                  {user && (
                    <TvButton variant="ghost" size="sm" icon="chain-confirm" onClick={() => {
                      void verifyCaseIntegrity(selected.id).then((result) => setIntegrity(
                        `Event chain ${result.eventChain.valid ? "valid" : "BROKEN"} (${result.eventChain.eventCount} events) · checksum ${result.checksum.valid === null ? "not stored" : result.checksum.valid ? "valid" : "MISMATCH"}`
                      )).catch((cause) => setIntegrity(cause instanceof Error ? cause.message : "Integrity check failed"));
                    }}>Verify integrity</TvButton>
                  )}
                  {detailLoading && <span className="self-center text-[11px] text-ink-3">loading detail…</span>}
                </div>
                {integrity && <p role="status" className="rounded border border-line-subtle bg-workspace px-3 py-2 text-[12px] text-ink-2">{integrity}</p>}
              </header>

              <TvTabs tabs={detailTabs} value={tab} onValueChange={setTab} />

              {tab === "overview" && (
                <div className="flex flex-col gap-4">
                  <section>
                    <h3 className="tvy-label text-ink-2">Reported signal</h3>
                    <p className="tvy-body-s mt-1 whitespace-pre-wrap break-words leading-[1.6] text-ink-2">{selected.description || "No description recorded."}</p>
                  </section>
                  <section className="grid grid-cols-2 gap-2 text-[12px] text-ink-2">
                    <p><span className="text-ink-3">Language:</span> {selected.language ?? "—"}</p>
                    <p><span className="text-ink-3">Sentiment:</span> {selected.sentiment ?? "—"}</p>
                    <p><span className="text-ink-3">Suggested category:</span> {selected.suggestedCategory ?? "—"}{selected.categoryConfidence ? ` (${Math.round(selected.categoryConfidence * 100)}%)` : ""}</p>
                    <p><span className="text-ink-3">Duplicate flag:</span> {selected.duplicateOfRef ? `${selected.duplicateOfRef} (${Math.round((selected.duplicateScore ?? 0) * 100)}%)` : "none"}</p>
                    <p><span className="text-ink-3">Due:</span> {formatDate(selected.dueAt)}</p>
                    <p><span className="text-ink-3">Reopened:</span> {selected.reopenedCount ?? 0}</p>
                    <p><span className="text-ink-3">Checksum:</span> <span className="tvy-mono-s break-all">{selected.checksum?.slice(0, 24) ?? "—"}…</span> {selected.checksumValid === true && "✓"} {selected.checksumValid === false && "✗ mismatch"}</p>
                    <p><span className="text-ink-3">Tags:</span> {(selected.tags ?? []).map((tag) => tag.tag).join(", ") || "—"}</p>
                  </section>
                  {selected.resolution && <section><h3 className="tvy-label text-ink-2">Verified resolution</h3><p className="tvy-body-s mt-1 text-ink-2">{selected.resolution}</p></section>}
                  {selected.receipt && <section className="rounded border border-ok-line bg-ok-bg p-3"><h3 className="tvy-label text-ink">Receipt · {selected.receipt.externalRef}</h3><p className="tvy-body-s mt-1 text-ink-2">{selected.receipt.adapter} — {selected.receipt.status}. {selected.receipt.detail}</p></section>}
                  <section>
                    <h3 className="tvy-label text-ink-2">Hash-chained events ({selected.events?.length ?? 0})</h3>
                    <ol className="mt-2 flex max-h-[300px] flex-col gap-2 overflow-auto pr-1">
                      {(selected.events ?? []).slice().reverse().map((event) => (
                        <li key={`${event.sequence}-${event.createdAt}`} className="rounded border border-line-subtle bg-workspace px-3 py-2 text-[12px]">
                          <p className="text-ink"><span className="tvy-mono-s text-ink-3">#{event.sequence ?? "?"}</span> {event.actor} — {event.action}</p>
                          {event.detail && <p className="mt-0.5 text-ink-2">{event.detail}</p>}
                          <p className="mt-0.5 text-[10px] text-ink-3">{formatDate(event.createdAt)}{event.hash ? ` · ${event.hash.slice(0, 16)}…` : ""}</p>
                        </li>
                      ))}
                    </ol>
                  </section>
                </div>
              )}

              {tab === "workflow" && (
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-2">
                    <label htmlFor="tvy-ws-reason" className="tvy-label text-ink-2">Reason / operator note (recorded on the event)</label>
                    <TvInput id="tvy-ws-reason" value={reasonDraft} onChange={(event) => setReasonDraft(event.target.value)} placeholder="Why this change is being made…" maxLength={500} />
                  </div>
                  <section className="grid gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                      <label htmlFor="tvy-ws-assign" className="tvy-label text-ink-2">Assignment</label>
                      <div className="flex gap-2">
                        <TvSelect id="tvy-ws-assign" value={assignValue} onChange={(event) => setAssignValue(event.target.value)}>
                          {ASSIGNEES.map((assignee) => <option key={assignee.id} value={assignee.id}>{assignee.label}</option>)}
                        </TvSelect>
                        <TvButton variant="secondary" size="sm" loading={busy === "assignment"} onClick={() => void applyAssignee()}>Assign</TvButton>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="tvy-ws-priority" className="tvy-label text-ink-2">Priority override</label>
                      <div className="flex gap-2">
                        <TvSelect id="tvy-ws-priority" value={priorityDraft} onChange={(event) => setPriorityDraft(event.target.value)}>
                          <option value="routine">Routine</option><option value="elevated">Elevated</option><option value="critical">Critical</option>
                        </TvSelect>
                        <TvButton variant="secondary" size="sm" loading={busy === "priority"} disabled={!isApprover} onClick={() => void mutate({ action: "set_priority", priority: priorityDraft }, "priority override")}>Set</TvButton>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="tvy-ws-due" className="tvy-label text-ink-2">SLA due date</label>
                      <div className="flex gap-2">
                        <TvInput id="tvy-ws-due" type="datetime-local" value={dueDraft} onChange={(event) => setDueDraft(event.target.value)} />
                        <TvButton variant="secondary" size="sm" loading={busy === "sla"} onClick={() => void applyDue()}>Set due</TvButton>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="tvy-ws-tags" className="tvy-label text-ink-2">Tags (comma-separated)</label>
                      <div className="flex gap-2">
                        <TvInput id="tvy-ws-tags" value={tagsDraft} onChange={(event) => setTagsDraft(event.target.value)} placeholder="drainage, repeat, ward-3" />
                        <TvButton variant="secondary" size="sm" loading={busy === "tags"} onClick={() => void applyTags()}>Save tags</TvButton>
                      </div>
                    </div>
                  </section>
                  <section className="flex flex-wrap items-center gap-2 border-t border-line-subtle pt-3">
                    <TvButton variant="secondary" size="sm" icon="agent-core" loading={busy === "escalate"} disabled={!isApprover} onClick={() => void mutate({ action: "escalate" }, "escalation")}>Escalate</TvButton>
                    {selected.stage === "resolved" && <TvButton variant="secondary" size="sm" icon="int-sync" loading={busy === "reopen"} disabled={!isApprover} onClick={() => void mutate({ action: "reopen" }, "reopen")}>Reopen case</TvButton>}
                    {selected.archivedAt ? (
                      <TvButton variant="ghost" size="sm" disabled={!isApprover} onClick={() => void mutate({ action: "restore" }, "restore")}>Restore from archive</TvButton>
                    ) : (
                      <TvButton variant="ghost" size="sm" disabled={!isApprover} onClick={() => void mutate({ action: "archive" }, "archive")}>Archive case</TvButton>
                    )}
                  </section>
                  <section className="flex flex-wrap items-end gap-2 border-t border-line-subtle pt-3">
                    <label className="flex flex-col gap-1">
                      <span className="tvy-label text-ink-2">Resolution outcome</span>
                      <TvSelect value={outcomeDraft} onChange={(event) => setOutcomeDraft(event.target.value)}>
                        <option value="resolved_verified">Resolved · verified</option>
                        <option value="resolved_partial">Resolved · partial</option>
                        <option value="duplicate">Duplicate</option>
                        <option value="referred">Referred to another authority</option>
                        <option value="no_action">No action required</option>
                      </TvSelect>
                    </label>
                    <TvButton variant="secondary" size="sm" loading={busy === "outcome"} onClick={() => void mutate({ action: "outcome", resolutionOutcome: outcomeDraft }, "resolution outcome")}>Record outcome</TvButton>
                    {selected.resolutionOutcome && <TvBadge tone="success">outcome: {selected.resolutionOutcome}</TvBadge>}
                  </section>
                  {!isApprover && <p className="text-[12px] text-ink-3">Your role can assign, tag and comment; priority overrides, escalation, reopen and archive require approval permission.</p>}
                </div>
              )}

              {tab === "collab" && (
                <div className="flex flex-col gap-4">
                  <section className="flex flex-col gap-2">
                    <h3 className="tvy-label text-ink-2">Comments ({selected.comments?.length ?? 0})</h3>
                    <div className="flex max-h-[240px] flex-col gap-2 overflow-auto pr-1">
                      {(selected.comments ?? []).length === 0 && <p className="tvy-body-s text-ink-3">No comments yet.</p>}
                      {(selected.comments ?? []).map((comment) => (
                        <article key={comment.id} className="rounded border border-line-subtle bg-workspace p-3 text-[12.5px]">
                          <p className="text-ink"><strong>{comment.authorName}</strong> <TvBadge tone={comment.visibility === "staff" ? "warning" : "neutral"}>{comment.visibility}</TvBadge></p>
                          <p className="mt-1 whitespace-pre-wrap break-words text-ink-2">{comment.body}</p>
                          <p className="mt-1 text-[10px] text-ink-3">{formatDate(comment.createdAt)}</p>
                        </article>
                      ))}
                    </div>
                    <label htmlFor="tvy-ws-comment" className="tvy-label text-ink-2">Add comment</label>
                    <TvTextarea id="tvy-ws-comment" rows={2} value={commentBody} onChange={(event) => setCommentBody(event.target.value)} maxLength={2000} placeholder="Context for the reporter or staff…" />
                    <div className="flex flex-wrap items-center gap-2">
                      {isStaff && (
                        <TvSelect aria-label="Comment visibility" value={commentVisibility} onChange={(event) => setCommentVisibility(event.target.value as "participants" | "staff")} className="max-w-[200px]">
                          <option value="staff">Staff only</option><option value="participants">Visible to reporter</option>
                        </TvSelect>
                      )}
                      <TvButton variant="primary" size="sm" loading={busy === "comment"} disabled={commentBody.trim().length === 0} onClick={() => void submitComment()}>Add comment</TvButton>
                    </div>
                  </section>
                  <section className="flex flex-col gap-2 border-t border-line-subtle pt-3">
                    <h3 className="tvy-label text-ink-2">Linked cases ({selected.links?.length ?? 0})</h3>
                    {(selected.links ?? []).length === 0 && <p className="tvy-body-s text-ink-3">No linked cases.</p>}
                    {(selected.links ?? []).map((link) => (
                      <p key={link.id} className="text-[12.5px] text-ink-2">
                        <TvBadge tone={link.relation === "duplicate" ? "warning" : "neutral"}>{link.relation}</TvBadge>{" "}
                        {link.linkedCase ? <button type="button" className="underline hover:text-accent-text" onClick={() => setSelectedId(link.linkedCase!.id)}>{link.linkedCase.ref} — {link.linkedCase.title}</button> : link.linkedCaseId}
                      </p>
                    ))}
                    {isStaff && (
                      <div className="flex flex-wrap items-center gap-2">
                        <TvInput aria-label="Linked case reference" value={linkRef} onChange={(event) => setLinkRef(event.target.value)} placeholder="TAV-2026-0412" className="max-w-[180px]" />
                        <TvSelect aria-label="Link relation" value={linkRelation} onChange={(event) => setLinkRelation(event.target.value as "related" | "duplicate" | "blocks")}>
                          <option value="related">Related</option><option value="duplicate">Duplicate</option><option value="blocks">Blocks</option>
                        </TvSelect>
                        <TvButton variant="secondary" size="sm" loading={busy === "link"} disabled={linkRef.trim().length < 3} onClick={() => void submitLink()}>Link case</TvButton>
                      </div>
                    )}
                  </section>
                </div>
              )}

              {tab === "evidence" && (
                <div className="flex flex-col gap-4">
                  <section className="flex flex-col gap-2">
                    <h3 className="tvy-label text-ink-2">Evidence registry ({selected.evidence?.length ?? 0})</h3>
                    {(selected.evidence ?? []).length === 0 && <p className="tvy-body-s text-ink-3">No evidence metadata recorded.</p>}
                    {(selected.evidence ?? []).map((item) => (
                      <article key={item.id} className="rounded border border-line-subtle bg-workspace p-3 text-[12.5px]">
                        <p className="text-ink"><strong>{item.label}</strong> <TvBadge tone={item.status === "verified" ? "success" : item.status === "rejected" ? "danger" : "neutral"}>{item.kind} · {item.status}</TvBadge></p>
                        {item.url && <p className="mt-1 break-all text-[11px]"><a className="underline" href={item.url} target="_blank" rel="noreferrer noopener">{item.url}</a></p>}
                        {item.sha256 && <p className="tvy-mono-s mt-1 break-all text-[10px] text-ink-3">SHA-256 {item.sha256}</p>}
                        <p className="mt-1 text-[10px] text-ink-3">{formatDate(item.createdAt)}</p>
                      </article>
                    ))}
                    <div className="grid gap-2 sm:grid-cols-2">
                      <TvInput aria-label="Evidence label" value={evidenceLabel} onChange={(event) => setEvidenceLabel(event.target.value)} placeholder="e.g. Field photo metadata" maxLength={160} />
                      <TvSelect aria-label="Evidence kind" value={evidenceKind} onChange={(event) => setEvidenceKind(event.target.value)}>
                        <option value="link">Link</option><option value="photo">Photo</option><option value="document">Document</option><option value="note">Note</option>
                      </TvSelect>
                      <TvInput aria-label="Evidence URL" value={evidenceUrl} onChange={(event) => setEvidenceUrl(event.target.value)} placeholder="https://…" className="sm:col-span-2" maxLength={500} />
                    </div>
                    <div>
                      <TvButton variant="secondary" size="sm" loading={busy === "evidence"} disabled={evidenceLabel.trim().length < 2} onClick={() => void submitEvidence()}>Register evidence metadata</TvButton>
                    </div>
                  </section>
                  <section className="flex flex-col gap-2 border-t border-line-subtle pt-3">
                    <h3 className="tvy-label text-ink-2">Reporter feedback ({selected.feedback?.length ?? 0})</h3>
                    {(selected.feedback ?? []).length === 0 && <p className="tvy-body-s text-ink-3">No feedback yet. The reporter can rate the resolution once executed or resolved.</p>}
                    {(selected.feedback ?? []).map((item) => (
                      <p key={item.id} className="text-[12.5px] text-ink-2"><strong>{item.rating}/5</strong> — {item.comment || "No comment"} <span className="text-ink-3">· {formatDate(item.createdAt)}</span></p>
                    ))}
                    <div className="flex flex-wrap items-end gap-2">
                      <label className="flex flex-col gap-1"><span className="tvy-label text-ink-2">Rating</span>
                        <TvSelect value={rating} onChange={(event) => setRating(event.target.value)} aria-label="Feedback rating">
                          {[5, 4, 3, 2, 1].map((value) => <option key={value} value={String(value)}>{value} / 5</option>)}
                        </TvSelect>
                      </label>
                      <div className="min-w-[220px] flex-1">
                        <TvInput aria-label="Feedback comment" value={feedbackComment} onChange={(event) => setFeedbackComment(event.target.value)} placeholder="Optional comment for the relay" maxLength={1000} />
                      </div>
                      <TvButton variant="secondary" size="sm" loading={busy === "feedback"} onClick={() => void submitFeedback()}>Submit feedback</TvButton>
                    </div>
                    <p className="text-[11px] text-ink-3">Feedback is accepted only from the case reporter (contributor account) after execution or resolution.</p>
                  </section>
                </div>
              )}

              {tab === "intel" && (
                <div className="flex flex-col gap-4">
                  <section className="grid grid-cols-2 gap-2 text-[12.5px] text-ink-2">
                    <p><span className="tvy-label text-ink-3">LANGUAGE</span><br />{selected.language ?? "—"}</p>
                    <p><span className="tvy-label text-ink-3">SENTIMENT</span><br />{selected.sentiment ?? "—"}</p>
                    <p><span className="tvy-label text-ink-3">SUGGESTED CATEGORY</span><br />{selected.suggestedCategory ?? "—"} {selected.categoryConfidence ? `${Math.round(selected.categoryConfidence * 100)}%` : ""}</p>
                    <p><span className="tvy-label text-ink-3">DUPLICATE SCORE</span><br />{selected.duplicateScore === null || selected.duplicateScore === undefined ? "—" : `${Math.round(selected.duplicateScore * 100)}%`}{selected.duplicateOfRef ? ` · ${selected.duplicateOfRef}` : ""}</p>
                  </section>
                  <section className="rounded border border-line-subtle bg-workspace p-3">
                    <h3 className="tvy-h4">Policy simulator</h3>
                    <p className="tvy-body-s mt-1 text-ink-2">Evaluate a governed action against the policy registry for your current role. No state is changed.</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <TvSelect aria-label="Policy action" value={policyAction} onChange={(event) => setPolicyAction(event.target.value)}>
                        {["case.assign", "case.priority.override", "case.set_due", "case.escalate", "case.reopen", "case.archive", "case.comment.staff", "case.export", "workorder.execute", "webhook.retry", "case.delete"].map((action) => <option key={action} value={action}>{action}</option>)}
                      </TvSelect>
                      <TvButton variant="secondary" size="sm" onClick={() => { void simulatePolicy(policyAction).then((result) => setPolicyResult(`${result.decision.allowed ? "ALLOWED" : "DENIED"} · ${result.decision.policyId ?? "no policy"} · ${result.decision.reason}`)).catch((cause) => setPolicyResult(cause instanceof Error ? cause.message : "Simulation failed")); }}>Simulate</TvButton>
                    </div>
                    {policyResult && <p role="status" className="mt-2 text-[12px] text-ink">{policyResult}</p>}
                  </section>
                  <section className="flex flex-wrap items-center gap-2 border-t border-line-subtle pt-3">
                    <TvButton variant="secondary" size="sm" icon="comm-message" loading={busy === "notify"} onClick={() => {
                      if (!selected) return;
                      setBusy("notify");
                      void notifyReporter(selected.id)
                        .then((result) => push({ title: "Reporter notified", body: `Email accepted by the provider (${result.providerId.slice(0, 16)}…).`, tone: "success" }))
                        .catch((cause) => push({ title: "Notification not sent", body: cause instanceof Error ? cause.message : "Try again shortly.", tone: "danger" }))
                        .finally(() => { setBusy(null); void loadDetail(selected.id); });
                    }}>Email verified reporter</TvButton>
                    <TvBadge tone="neutral" icon="sec-lock">only sent when reporter verified email and enabled notifications</TvBadge>
                  </section>
                </div>
              )}
            </>
          )}
        </TvCard>
      </div>

      {/* Notifications + analytics + activity */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <TvCard elevation="low" padding="p-4" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="tvy-h4">Alerts & tasks</h3>
            {notifications && <TvBadge tone={notifications.counts.critical ? "danger" : "neutral"} dot>{notifications.counts.critical} critical · {notifications.counts.warning} warning</TvBadge>}
          </div>
          {(notifications?.notifications ?? []).length === 0 ? (
            <p className="tvy-body-s text-ink-3">No overdue, due-soon or unassigned cases right now.</p>
          ) : (
            <ul className="flex max-h-[300px] flex-col gap-2 overflow-auto pr-1">
              {(notifications?.notifications ?? []).slice(0, 14).map((item) => (
                <li key={item.id}>
                  <button type="button" className="w-full rounded border border-line-subtle bg-workspace p-2.5 text-left hover:border-line" onClick={() => { setSelectedId(item.caseId); setTab("overview"); }}>
                    <div className="flex items-center justify-between gap-2"><span className="text-[12.5px] font-medium text-ink">{item.title}</span><TvBadge tone={item.severity === "critical" ? "danger" : item.severity === "warning" ? "warning" : "info"}>{item.severity}</TvBadge></div>
                    <p className="mt-1 text-[11.5px] text-ink-2">{item.body}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </TvCard>

        <TvCard elevation="low" padding="p-4" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="tvy-h4">Operations analytics</h3>
            <TvButton variant="ghost" size="sm" onClick={() => window.open("/api/analytics/export?format=csv", "_blank", "noopener,noreferrer")}>Export</TvButton>
          </div>
          {analytics ? (
            <>
              <dl className="grid grid-cols-2 gap-2 text-[12px]">
                <div><dt className="tvy-micro text-ink-3">SLA COMPLIANCE</dt><dd className="tvy-num text-[18px] font-semibold text-ink">{analytics.sla.complianceRate === null ? "—" : `${Math.round(analytics.sla.complianceRate * 100)}%`}</dd></div>
                <div><dt className="tvy-micro text-ink-3">FEEDBACK AVG</dt><dd className="tvy-num text-[18px] font-semibold text-ink">{analytics.feedback.average === null ? "—" : `${analytics.feedback.average}/5 (${analytics.feedback.count})`}</dd></div>
              </dl>
              <div>
                <p className="tvy-micro text-ink-3">AGING</p>
                <ul className="mt-1 flex flex-col gap-1 text-[12px] text-ink-2">
                  {analytics.aging.map((bucket) => <li key={bucket.label} className="flex items-center justify-between gap-2"><span>{bucket.label}</span><span className="tvy-num text-ink">{bucket.count}</span></li>)}
                </ul>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {analytics.byLanguage.slice(0, 4).map((item) => <TvBadge key={item.language} tone="neutral">{item.language}: {item.count}</TvBadge>)}
                {analytics.bySentiment.map((item) => <TvBadge key={item.sentiment} tone="info">{item.sentiment}: {item.count}</TvBadge>)}
              </div>
              {analytics.byTag.length > 0 && <p className="text-[11.5px] text-ink-2">Top tags: {analytics.byTag.slice(0, 6).map((tag) => `${tag.tag} (${tag.count})`).join(" · ")}</p>}
            </>
          ) : <p className="tvy-body-s text-ink-3">Analytics load for analyst, operator and command roles.</p>}
        </TvCard>

        <TvCard elevation="low" padding="p-4" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Recent activity</h3>
          {(activity?.activity ?? []).length === 0 ? (
            <p className="tvy-body-s text-ink-3">No recorded activity yet.</p>
          ) : (
            <ol className="flex max-h-[300px] flex-col gap-2 overflow-auto pr-1">
              {(activity?.activity ?? []).slice(0, 12).map((item) => (
                <li key={item.id} className="rounded border border-line-subtle bg-workspace px-2.5 py-2 text-[12px]">
                  <p className="text-ink"><strong>{item.actor}</strong> — {item.action}</p>
                  {item.case && <button type="button" className="tvy-mono-s text-[10px] text-accent-text underline" onClick={() => { setSelectedId(item.case!.id); setTab("overview"); }}>{item.case.ref}</button>}
                  <p className="text-[10px] text-ink-3">{formatDate(item.createdAt)}</p>
                </li>
              ))}
            </ol>
          )}
        </TvCard>
      </section>
    </ViewFrame>
  );
}
