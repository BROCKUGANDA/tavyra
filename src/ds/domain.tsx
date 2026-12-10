"use client";
/**
 * TAVYRA domain components — the operational vocabulary of the product:
 * cases, approvals, agents, evidence chains, integrations and blockchain
 * proof anchoring. Every component carries status via icon + text + colour
 * (never colour alone) and inherits the three-theme token system.
 */
import { useState } from "react";
import { motion } from "framer-motion";
import { TavyraIcon } from "@tavyra/icons";
import { RelayGlyph } from "@tavyra/glyphs";
import {
  TvBadge, TvButton, TvCard, StatusDot, ConfidenceMeter, TvSeparator, EmptyState,
  TvIconButton, cx, type BadgeTone,
} from "./primitives";
import { Timeline, type TimelineEvent } from "./data";
import { TvTooltip } from "./overlays";
import { useMotion } from "./motion";

/* ================================ OPERATIONS ================================ */

export interface CaseSummary {
  id: string;
  ref: string;
  title: string;
  category: string;
  priority: "routine" | "elevated" | "critical";
  status: string;
  location: string;
  reporterSafe: boolean;
  assignedOrg?: string;
  updatedAt: string;
  evidenceCount: number;
  confidence?: number;
}

const PRIORITY_TONE: Record<CaseSummary["priority"], BadgeTone> = { routine: "neutral", elevated: "warning", critical: "danger" };

export function CaseCard({ c, onOpen, selected }: { c: CaseSummary; onOpen?: () => void; selected?: boolean }) {
  return (
    <TvCard
      as="article"
      elevation={selected ? "medium" : "low"}
      className={cx("flex cursor-pointer flex-col gap-3 transition-shadow hover:tvy-shadow-medium", selected && "border-accent/40")}
      onClick={onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e: React.KeyboardEvent) => { if (onOpen && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onOpen(); } }}
      aria-label={`Open case ${c.ref}: ${c.title}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="tvy-mono-s text-ink-3">{c.ref}</span>
        <TvBadge tone={PRIORITY_TONE[c.priority]} dot={c.priority !== "routine"}>{c.priority}</TvBadge>
      </div>
      <div>
        <h4 className="text-[14px] font-semibold leading-snug text-ink">{c.title}</h4>
        <p className="tvy-body-s mt-0.5 text-ink-3">{c.category} · {c.location}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <TvBadge tone="neutral" icon="evidence-document">{c.evidenceCount} evidence</TvBadge>
        <TvBadge tone="info">{c.status}</TvBadge>
        {c.reporterSafe && <TvTooltip content="Reporter identity protected"><span><TvBadge tone="accent" icon="sec-shield">privacy</TvBadge></span></TvTooltip>}
      </div>
      <div className="flex items-center justify-between border-t border-line-subtle pt-2.5">
        <span className="tvy-micro text-ink-3">{c.assignedOrg ?? "Unassigned"}</span>
        <span className="tvy-mono-s text-ink-3">{c.updatedAt}</span>
      </div>
    </TvCard>
  );
}

export interface ApprovalRequest {
  id: string;
  action: string;
  requestedBy: string;
  glyph: string;
  risk: "low" | "medium" | "high" | "critical";
  policy: string;
  evidenceRefs: string[];
  reversible: boolean;
  summary: string;
  requestedAt: string;
}

const RISK_TONE: Record<ApprovalRequest["risk"], BadgeTone> = { low: "neutral", medium: "info", high: "warning", critical: "danger" };

export function ActionApprovalPanel({
  request, onApprove, onReject, onModify, busy,
}: {
  request: ApprovalRequest;
  onApprove?: () => void;
  onReject?: () => void;
  onModify?: () => void;
  busy?: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <TvCard as="section" elevation="medium" padding="p-5" className="flex flex-col gap-4" aria-label={`Approval request ${request.id}`}>
      <header className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <RelayGlyph glyph={request.glyph} size={36} className="text-accent-text" animated />
          <div>
            <h3 className="text-[15px] font-semibold text-ink">{request.action}</h3>
            <p className="tvy-body-s text-ink-3">
              Proposed by <span className="text-ink-2">{request.requestedBy}</span> · {request.requestedAt}
            </p>
          </div>
        </div>
        <TvBadge tone={RISK_TONE[request.risk]} dot={request.risk !== "low"}>{request.risk} risk</TvBadge>
      </header>

      <p className="tvy-body-s max-w-[68ch] leading-[1.6] text-ink-2">{request.summary}</p>

      <dl className="grid grid-cols-1 gap-2 rounded-[var(--tvy-radius-md)] border border-line-subtle bg-[var(--tvy-color-surface-workspace)] p-3 text-[12.5px] sm:grid-cols-2">
        <div className="flex gap-2"><dt className="tvy-micro pt-0.5 text-ink-3">Policy</dt><dd className="tvy-mono-s text-ink-2">{request.policy}</dd></div>
        <div className="flex gap-2"><dt className="tvy-micro pt-0.5 text-ink-3">Reversible</dt><dd className="text-ink-2">{request.reversible ? "Yes — compensation path defined" : "No — irreversible external commitment"}</dd></div>
        <div className="flex gap-2 sm:col-span-2">
          <dt className="tvy-micro pt-0.5 text-ink-3">Evidence</dt>
          <dd className="flex flex-wrap gap-1.5">
            {request.evidenceRefs.map((r) => <span key={r} className="tvy-mono-s rounded border border-line-subtle bg-panel px-1.5 py-0.5 text-ink-2">{r}</span>)}
          </dd>
        </div>
      </dl>

      <footer className="flex flex-wrap items-center gap-2">
        {!confirming ? (
          <>
            <TvButton variant="primary" icon="gov-approval" onClick={() => (request.reversible ? onApprove?.() : setConfirming(true))} loading={busy} haptic="criticalConfirmation">
              Approve
            </TvButton>
            <TvButton variant="secondary" onClick={onModify}>Request modification</TvButton>
            <TvButton variant="danger" onClick={onReject} haptic="warning">Reject</TvButton>
          </>
        ) : (
          <div className="flex flex-1 flex-col gap-2 rounded-[var(--tvy-radius-md)] border border-warn-line bg-warn-bg p-3">
            <p className="text-[12.5px] font-semibold text-ink">
              This action is irreversible and commits an external organization. Confirm authorization.
            </p>
            <div className="flex gap-2">
              <TvButton variant="danger" size="sm" icon="gov-approval" onClick={() => { setConfirming(false); onApprove?.(); }} haptic="criticalConfirmation">
                Confirm approval
              </TvButton>
              <TvButton variant="ghost" size="sm" onClick={() => setConfirming(false)}>Cancel</TvButton>
            </div>
          </div>
        )}
      </footer>
    </TvCard>
  );
}

export function ResolutionCard({ caseRef, verifiedBy, outcome, verifiedAt, notes }: {
  caseRef: string; verifiedBy: string; outcome: "verified" | "disputed" | "pending"; verifiedAt: string; notes: string;
}) {
  const tone: BadgeTone = outcome === "verified" ? "success" : outcome === "disputed" ? "danger" : "pending";
  return (
    <TvCard className="flex flex-col gap-3" elevation="low">
      <div className="flex items-center justify-between">
        <TvBadge tone={tone} dot icon={outcome === "verified" ? "chain-confirm" : outcome === "disputed" ? "sys-dot-crit" : "sys-dot-warn"}>
          {outcome === "verified" ? "Resolution verified" : outcome === "disputed" ? "Disputed" : "Verification pending"}
        </TvBadge>
        <span className="tvy-mono-s text-ink-3">{caseRef}</span>
      </div>
      <p className="tvy-body-s leading-[1.55] text-ink-2">{notes}</p>
      <p className="tvy-micro text-ink-3">Verified by {verifiedBy} · {verifiedAt}</p>
    </TvCard>
  );
}

export function WorkOrderCard({ ref_, system, status, syncedAt, detail }: { ref_: string; system: string; status: string; syncedAt: string; detail: string }) {
  return (
    <TvCard className="flex items-center justify-between gap-4" elevation="flat" padding="p-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="tvy-mono-s text-ink">{ref_}</span>
          <TvBadge tone="neutral">{system}</TvBadge>
        </div>
        <p className="tvy-body-s mt-1 truncate text-ink-2">{detail}</p>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-[12.5px] font-medium text-ink">{status}</p>
        <p className="tvy-micro text-ink-3">synced {syncedAt}</p>
      </div>
    </TvCard>
  );
}

export function AssignmentPanel({ org, operator, deadline, onReassign }: { org: string; operator: string; deadline: string; onReassign?: () => void }) {
  return (
    <TvCard className="flex flex-col gap-3" elevation="flat" padding="p-4" aria-label="Assignment">
      <h3 className="tvy-label text-ink-2">Assignment</h3>
      <div className="grid grid-cols-2 gap-3 text-[13px]">
        <div><p className="tvy-micro text-ink-3">Organization</p><p className="mt-0.5 font-medium text-ink">{org}</p></div>
        <div><p className="tvy-micro text-ink-3">Operator</p><p className="mt-0.5 font-medium text-ink">{operator}</p></div>
        <div><p className="tvy-micro text-ink-3">Deadline</p><p className="tvy-mono-s mt-0.5 text-ink-2">{deadline}</p></div>
      </div>
      {onReassign && <TvButton variant="secondary" size="sm" icon="ops-handoff" onClick={onReassign}>Reassign</TvButton>}
    </TvCard>
  );
}

/* ================================== AGENTS ================================== */

export function AgentIdentityCard({ glyph, name, role, status, activeRuns, queue, avgDuration, successRate, onOpen }: {
  glyph: string; name: string; role: string; status: "active" | "idle" | "degraded" | "offline";
  activeRuns: number; queue: number; avgDuration: string; successRate: number; onOpen?: () => void;
}) {
  const tone: BadgeTone = status === "active" ? "success" : status === "idle" ? "neutral" : status === "degraded" ? "warning" : "danger";
  return (
    <TvCard
      as="article"
      elevation="low"
      className={cx("flex flex-col gap-3 transition-shadow hover:tvy-shadow-medium", onOpen && "cursor-pointer")}
      onClick={onOpen}
      role={onOpen ? "button" : undefined}
      tabIndex={onOpen ? 0 : undefined}
      onKeyDown={onOpen ? ((e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); } }) : undefined}
      aria-label={`${name}: ${role}`}
    >
      <div className="flex items-center gap-3">
        <span className={cx(
          "flex h-12 w-12 items-center justify-center rounded-[var(--tvy-radius-lg)] border",
          status === "active" ? "border-ok-line bg-ok-bg" : status === "degraded" ? "border-warn-line bg-warn-bg" : "border-line bg-[var(--tvy-color-surface-workspace)]"
        )}>
          <RelayGlyph glyph={glyph} size={28} animated={status === "active"} className={status === "active" ? "text-ok" : "text-ink-2"} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h4 className="text-[15px] font-semibold text-ink">{name}</h4>
            <TvBadge tone={tone} dot={status === "active"}>{status}</TvBadge>
          </div>
          <p className="tvy-body-s truncate text-ink-3">{role}</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 border-t border-line-subtle pt-3 text-center">
        <div><p className="tvy-num text-[15px] font-semibold text-ink">{activeRuns}</p><p className="tvy-micro text-ink-3">active</p></div>
        <div><p className="tvy-num text-[15px] font-semibold text-ink">{queue}</p><p className="tvy-micro text-ink-3">queued</p></div>
        <div><p className="tvy-mono-s pt-1 text-[13px] font-medium text-ink">{avgDuration}</p><p className="tvy-micro text-ink-3">avg run</p></div>
      </div>
      <ConfidenceMeter value={successRate} label={`${name} success rate`} size="sm" />
    </TvCard>
  );
}

export function AgentStatus({ glyph, name, stage, detail, live }: { glyph: string; name: string; stage: string; detail?: string; live?: boolean }) {
  return (
    <div className="flex items-center gap-3 rounded-[var(--tvy-radius-md)] border border-line-subtle bg-panel px-3 py-2.5">
      <RelayGlyph glyph={glyph} size={22} animated={live} className="text-accent-text" />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-ink">{name} <span className="font-normal text-ink-3">— {stage}</span></p>
        {detail && <p className="tvy-mono-s truncate text-ink-3">{detail}</p>}
      </div>
      {live && <StatusDot tone="accent" pulse />}
    </div>
  );
}

export interface TraceStep {
  id: string;
  stage: string;
  agent: string;
  glyph?: string;
  status: "done" | "active" | "failed" | "skipped" | "awaiting";
  tool?: string;
  ms?: number;
  note?: string;
}

export function AgentExecutionTrace({ steps }: { steps: TraceStep[] }) {
  const iconFor = (s: TraceStep["status"]): { icon: string; cls: string } =>
    s === "done" ? { icon: "sys-dot-ok", cls: "text-ok" }
    : s === "active" ? { icon: "agent-processing", cls: "text-accent-text" }
    : s === "failed" ? { icon: "sys-dot-crit", cls: "text-crit" }
    : s === "awaiting" ? { icon: "human-gate", cls: "text-warn" }
    : { icon: "sys-pause", cls: "text-ink-3" };
  return (
    <ol className="flex flex-col gap-1.5" aria-label="Agent execution trace">
      {steps.map((s) => {
        const m = iconFor(s.status);
        return (
          <li key={s.id} className="flex items-start gap-3 rounded-[var(--tvy-radius-md)] px-2 py-2 transition-colors hover:bg-[var(--tvy-color-action-ghost)]">
            <span className={cx("mt-0.5 shrink-0", m.cls)}>
              {s.status === "active" ? <RelayPulseMini /> : <TavyraIcon name={m.icon} size={15} />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-[13px] font-medium text-ink">{s.stage}</span>
                <span className="tvy-micro text-ink-3">{s.agent}</span>
                {s.ms != null && <span className="tvy-mono-s text-ink-3">{s.ms}ms</span>}
              </div>
              {(s.tool || s.note) && (
                <p className="tvy-mono-s mt-0.5 text-ink-3">{[s.tool, s.note].filter(Boolean).join(" · ")}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function RelayPulseMini() {
  return (
    <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden className="motion-safe:animate-[tvy-core-pulse_1.2s_ease-in-out_infinite]">
      <circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="26 9" strokeLinecap="round" />
      <circle cx="8" cy="8" r="2" fill="currentColor" />
    </svg>
  );
}

export function AgentTaskPanel({ glyph, agent, task, stages, currentStage, approvalNeeded }: {
  glyph: string; agent: string; task: string; stages: string[]; currentStage: number; approvalNeeded?: boolean;
}) {
  const { enabled } = useMotion();
  return (
    <TvCard className="flex flex-col gap-4" elevation="low" aria-label={`Agent task: ${task}`}>
      <div className="flex items-center gap-3">
        <RelayGlyph glyph={glyph} size={26} animated className="text-accent-text" />
        <div>
          <p className="text-[13px] font-semibold text-ink">{task}</p>
          <p className="tvy-micro text-ink-3">{agent}</p>
        </div>
      </div>
      <ol className="flex flex-col gap-1" aria-label="Task stages">
        {stages.map((s, i) => {
          const state = i < currentStage ? "done" : i === currentStage ? (approvalNeeded ? "awaiting" : "active") : "pending";
          return (
            <li key={s} className="flex items-center gap-2.5 text-[13px]">
              <span className={cx(
                "flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-semibold",
                state === "done" && "border-ok bg-ok-bg text-ok",
                state === "active" && "border-accent text-accent-text",
                state === "awaiting" && "border-warn text-warn",
                state === "pending" && "border-line-subtle text-ink-3"
              )}>
                {state === "done" ? <TavyraIcon name="sys-dot-ok" size={12} /> : i + 1}
              </span>
              <motion.span
                initial={enabled ? { opacity: 0.6 } : false}
                animate={{ opacity: state === "pending" ? 0.55 : 1 }}
                className={cx("flex-1", state === "active" ? "font-medium text-ink" : "text-ink-2")}
              >
                {s}
              </motion.span>
              {state === "awaiting" && <TvBadge tone="pending" dot>human approval required</TvBadge>}
            </li>
          );
        })}
      </ol>
    </TvCard>
  );
}

export function AgentPermissionPanel({ permissions }: { permissions: Array<{ tool: string; scope: string; level: "read" | "draft" | "write" | "consequential" }> }) {
  const levelTone: Record<string, BadgeTone> = { read: "neutral", draft: "info", write: "warning", consequential: "danger" };
  return (
    <div className="overflow-hidden rounded-[var(--tvy-radius-lg)] border border-line-subtle" role="table" aria-label="Agent tool permissions">
      {permissions.map((p) => (
        <div key={p.tool} role="row" className="flex items-center justify-between gap-3 border-b border-line-subtle px-3.5 py-2.5 last:border-0">
          <div className="min-w-0">
            <p className="tvy-mono-s text-ink">{p.tool}</p>
            <p className="tvy-micro text-ink-3">{p.scope}</p>
          </div>
          <TvBadge tone={levelTone[p.level]}>{p.level}</TvBadge>
        </div>
      ))}
    </div>
  );
}

/* ================================= EVIDENCE ================================= */

export function EvidenceCard({ id, kind, source, capturedAt, status, confidence, checksum, onOpen }: {
  id: string; kind: string; source: string; capturedAt: string;
  status: "verified" | "unverified" | "conflict" | "stale"; confidence?: number; checksum?: string; onOpen?: () => void;
}) {
  const tone: BadgeTone = status === "verified" ? "success" : status === "conflict" ? "danger" : status === "stale" ? "warning" : "neutral";
  return (
    <TvCard
      as="article"
      elevation="low"
      padding="p-4"
      className={cx("flex flex-col gap-2.5", onOpen && "cursor-pointer transition-shadow hover:tvy-shadow-medium")}
      onClick={onOpen}
      role={onOpen ? "button" : undefined}
      aria-label={`Evidence ${id}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="tvy-mono-s text-ink-2">{id}</span>
        <TvBadge tone={tone} dot icon={status === "verified" ? "chain-confirm" : status === "conflict" ? "echo-ring" : undefined}>{status}</TvBadge>
      </div>
      <div className="tvy-mat-carto flex h-24 items-center justify-center rounded-[var(--tvy-radius-md)] border border-line-subtle">
        <TavyraIcon name={kind === "photo" ? "evidence-camera" : "evidence-document"} size={26} className="text-ink-3" />
      </div>
      <div className="flex items-center justify-between">
        <p className="tvy-body-s text-ink-2">{source}</p>
        <span className="tvy-mono-s text-ink-3">{capturedAt}</span>
      </div>
      {checksum && <p className="tvy-mono-s truncate text-ink-3">sha256:{checksum}</p>}
      {confidence != null && <ConfidenceMeter value={confidence} size="sm" />}
    </TvCard>
  );
}

export function ProvenanceTimeline({ events }: { events: TimelineEvent[] }) {
  return (
    <div>
      <h3 className="tvy-label mb-3 text-ink-2">Provenance chain</h3>
      <Timeline events={events} />
    </div>
  );
}

export function VerificationReceipt({ id, verifiedAt, verifier, method, result }: {
  id: string; verifiedAt: string; verifier: string; method: string; result: "passed" | "failed" | "inconclusive";
}) {
  const tone: BadgeTone = result === "passed" ? "success" : result === "failed" ? "danger" : "pending";
  return (
    <div className="rounded-[var(--tvy-radius-md)] border border-line-subtle bg-[var(--tvy-color-surface-workspace)] p-4">
      <div className="flex items-center justify-between">
        <TvBadge tone={tone} dot icon="evidence-seal">{result}</TvBadge>
        <span className="tvy-mono-s text-ink-3">{id}</span>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-[12.5px]">
        <div><dt className="tvy-micro text-ink-3">Verifier</dt><dd className="mt-0.5 text-ink-2">{verifier}</dd></div>
        <div><dt className="tvy-micro text-ink-3">Method</dt><dd className="mt-0.5 text-ink-2">{method}</dd></div>
        <div className="col-span-2"><dt className="tvy-micro text-ink-3">Timestamp</dt><dd className="tvy-mono-s mt-0.5 text-ink-2">{verifiedAt}</dd></div>
      </dl>
    </div>
  );
}

export function ChainOfCustodyPanel({ steps }: { steps: Array<{ actor: string; action: string; at: string; hash: string }> }) {
  return (
    <div className="overflow-hidden rounded-[var(--tvy-radius-lg)] border border-line-subtle bg-panel">
      <div className="border-b border-line-subtle px-4 py-3">
        <h3 className="tvy-label text-ink-2">Chain of custody</h3>
      </div>
      <ol>
        {steps.map((s, i) => (
          <li key={i} className="flex items-start gap-3 border-b border-line-subtle px-4 py-3 last:border-0">
            <span className="tvy-mono-s w-6 shrink-0 pt-0.5 text-ink-3">{String(i + 1).padStart(2, "0")}</span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] text-ink"><span className="font-medium">{s.actor}</span> <span className="text-ink-2">{s.action}</span></p>
              <p className="tvy-mono-s mt-0.5 truncate text-ink-3">{s.at} · {s.hash}</p>
            </div>
            <TavyraIcon name="evidence-chain" size={14} className="mt-1 shrink-0 text-ink-3" />
          </li>
        ))}
      </ol>
    </div>
  );
}

export function EvidenceComparison({ a, b }: { a: { label: string; value: string }; b: { label: string; value: string } }) {
  const conflict = a.value !== b.value;
  return (
    <div className={cx("grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-[var(--tvy-radius-md)] border p-3", conflict ? "border-crit-line bg-crit-bg" : "border-ok-line bg-ok-bg")}>
      <div className="min-w-0">
        <p className="tvy-micro text-ink-3">{a.label}</p>
        <p className="tvy-mono-s mt-0.5 truncate text-ink">{a.value}</p>
      </div>
      <span className={cx("text-[11px] font-semibold uppercase tracking-wider", conflict ? "text-crit" : "text-ok")}>{conflict ? "conflict" : "match"}</span>
      <div className="min-w-0 text-right">
        <p className="tvy-micro text-ink-3">{b.label}</p>
        <p className="tvy-mono-s mt-0.5 truncate text-ink">{b.value}</p>
      </div>
    </div>
  );
}

/* ============================ INTEGRATION / CHAIN =========================== */

export function IntegrationStatusBadge({ state }: { state: "connected" | "degraded" | "auth_expired" | "suspended" | "testing" | "draft" | "disconnected" }) {
  const map: Record<string, { tone: BadgeTone; label: string }> = {
    connected: { tone: "success", label: "connected" },
    degraded: { tone: "warning", label: "degraded" },
    auth_expired: { tone: "danger", label: "auth expired" },
    suspended: { tone: "pending", label: "suspended" },
    testing: { tone: "info", label: "testing" },
    draft: { tone: "neutral", label: "draft" },
    disconnected: { tone: "neutral", label: "disconnected" },
  };
  const m = map[state];
  return <TvBadge tone={m.tone} dot={state === "connected" || state === "degraded"}>{m.label}</TvBadge>;
}

export function ConnectorCard({ name, category, state, glyphIcon, latency, syncLag, lastError, onConfigure }: {
  name: string; category: string; state: Parameters<typeof IntegrationStatusBadge>[0]["state"];
  glyphIcon: string; latency?: string; syncLag?: string; lastError?: string; onConfigure?: () => void;
}) {
  return (
    <TvCard className="flex flex-col gap-3" elevation="low" padding="p-4">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-[var(--tvy-radius-md)] border border-line bg-[var(--tvy-color-surface-workspace)] text-ink-2">
          <TavyraIcon name={glyphIcon} size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <h4 className="truncate text-[14px] font-semibold text-ink">{name}</h4>
          <p className="tvy-micro text-ink-3">{category}</p>
        </div>
        <IntegrationStatusBadge state={state} />
      </div>
      <div className="flex items-center gap-4 border-t border-line-subtle pt-2.5">
        {latency && <span className="tvy-mono-s text-ink-3">p95 {latency}</span>}
        {syncLag && <span className="tvy-mono-s text-ink-3">lag {syncLag}</span>}
        {onConfigure && <TvButton variant="ghost" size="sm" className="ml-auto" onClick={onConfigure} iconEnd="nav-route">Configure</TvButton>}
      </div>
      {lastError && (
        <p className="tvy-mono-s truncate rounded-[var(--tvy-radius-sm)] border border-warn-line bg-warn-bg px-2 py-1 text-[11px] text-warn">{lastError}</p>
      )}
    </TvCard>
  );
}

export function WebhookInspector({ event, signatureValid, receivedAt, payloadPreview, tenantMatch }: {
  event: string; signatureValid: boolean; receivedAt: string; payloadPreview: string; tenantMatch: boolean;
}) {
  return (
    <TvCard className="flex flex-col gap-3" elevation="flat" padding="p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="tvy-mono-s text-ink">{event}</span>
        <div className="flex gap-1.5">
          <TvBadge tone={signatureValid ? "success" : "danger"} icon={signatureValid ? "sec-shield-check" : "sys-dot-crit"}>
            {signatureValid ? "signature valid" : "signature invalid"}
          </TvBadge>
          <TvBadge tone={tenantMatch ? "success" : "danger"}>{tenantMatch ? "tenant match" : "tenant mismatch"}</TvBadge>
        </div>
      </div>
      <p className="tvy-mono-s text-ink-3">{receivedAt}</p>
      <pre className="tvy-mono-s max-h-40 overflow-auto rounded-[var(--tvy-radius-sm)] border border-line-subtle bg-[var(--tvy-color-surface-sunken)] p-3 text-ink-2">{payloadPreview}</pre>
    </TvCard>
  );
}

export function ChainIdentity({ chain, address, protocol }: { chain: "ethereum" | "solana"; address: string; protocol: string }) {
  return (
    <div className="flex items-center gap-3 rounded-[var(--tvy-radius-md)] border border-line-subtle bg-panel px-3.5 py-2.5">
      <RelayGlyph glyph="relay-core" size={20} className="text-accent-text" />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-ink">{chain === "ethereum" ? "Ethereum" : "Solana"} <span className="tvy-micro text-ink-3">· {protocol}</span></p>
        <p className="tvy-mono-s truncate text-ink-3">{address}</p>
      </div>
      <TavyraIcon name="chain-link-blocks" size={15} className="text-ink-3" />
    </div>
  );
}

export function ProofAnchorCard({ batch, chain, txHash, state, confirmations, finality }: {
  batch: string; chain: string; txHash?: string;
  state: "pending" | "submitted" | "confirmed" | "finalized" | "failed";
  confirmations?: number; finality?: string;
}) {
  const tone: BadgeTone = state === "finalized" || state === "confirmed" ? "success" : state === "failed" ? "danger" : state === "submitted" ? "info" : "pending";
  return (
    <TvCard className="flex flex-col gap-3" elevation="low" padding="p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="tvy-mono-s text-ink">{batch}</span>
        <TvBadge tone={tone} dot={state === "pending" || state === "submitted"} icon={state === "finalized" ? "chain-confirm" : undefined}>{state}</TvBadge>
      </div>
      <div className="flex items-center justify-between text-[12.5px]">
        <span className="text-ink-2">{chain}</span>
        {confirmations != null && <span className="tvy-mono-s text-ink-3">{confirmations} confirmations</span>}
        {finality && <span className="tvy-micro text-ink-3">{finality}</span>}
      </div>
      {txHash && <p className="tvy-mono-s truncate rounded-[var(--tvy-radius-sm)] bg-[var(--tvy-color-surface-sunken)] px-2 py-1.5 text-ink-3">{txHash}</p>}
    </TvCard>
  );
}

export function MerkleProofViewer({ root, leaves, path }: { root: string; leaves: string[]; path: Array<{ level: number; hash: string; side: "L" | "R" }> }) {
  const [openLeaf, setOpenLeaf] = useState<string | null>(null);
  return (
    <TvCard className="flex flex-col gap-3" elevation="flat" padding="p-4" aria-label="Merkle proof">
      <div className="flex items-center justify-between">
        <h3 className="tvy-label text-ink-2">Merkle proof</h3>
        <TvBadge tone="accent" icon="chain-merkle">{leaves.length} leaves</TvBadge>
      </div>
      <div className="tvy-mono-s rounded-[var(--tvy-radius-sm)] border border-line-subtle bg-[var(--tvy-color-surface-sunken)] p-2.5">
        <p className="text-ink-3">root</p>
        <p className="truncate text-ink">{root}</p>
      </div>
      <ol className="flex flex-col gap-1">
        {path.map((p) => (
          <li key={p.level} className="flex items-center gap-2 rounded-[var(--tvy-radius-sm)] px-2 py-1.5 text-[12px] hover:bg-[var(--tvy-color-action-ghost)]">
            <TvBadge tone="neutral" mono>{p.side}</TvBadge>
            <span className="tvy-mono-s truncate text-ink-2">L{p.level} · {p.hash}</span>
          </li>
        ))}
      </ol>
      <TvSeparator />
      <div className="flex flex-wrap gap-1.5" role="list" aria-label="Leaf commitments">
        {leaves.map((l) => (
          <button
            key={l}
            role="listitem"
            onClick={() => setOpenLeaf(openLeaf === l ? null : l)}
            className={cx(
              "tvy-mono-s max-w-full truncate rounded-[var(--tvy-radius-xs)] border px-1.5 py-0.5 text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--tvy-color-focus-ring)]",
              openLeaf === l ? "border-accent text-accent-text" : "border-line-subtle text-ink-3 hover:text-ink-2"
            )}
          >
            {l}
          </button>
        ))}
      </div>
    </TvCard>
  );
}

export function TransactionTimeline({ txs }: { txs: Array<{ hash: string; kind: string; at: string; state: string }> }) {
  return (
    <ol className="flex flex-col gap-2" aria-label="Transaction timeline">
      {txs.map((t) => (
        <li key={t.hash} className="flex items-center justify-between gap-3 rounded-[var(--tvy-radius-md)] border border-line-subtle bg-panel px-3 py-2.5">
          <div className="min-w-0">
            <p className="tvy-mono-s truncate text-ink">{t.hash}</p>
            <p className="tvy-micro text-ink-3">{t.kind} · {t.at}</p>
          </div>
          <TvBadge tone={t.state === "finalized" ? "success" : t.state === "failed" ? "danger" : "pending"}>{t.state}</TvBadge>
        </li>
      ))}
    </ol>
  );
}

export function FinalityIndicator({ state, confirmations, required }: { state: "pending" | "submitted" | "confirmed" | "finalized"; confirmations: number; required: number }) {
  const stages = ["pending", "submitted", "confirmed", "finalized"] as const;
  const idx = stages.indexOf(state);
  return (
    <div role="status" aria-label={`Finality: ${state}, ${confirmations} of ${required} confirmations`} className="flex flex-col gap-2">
      <div className="flex items-center gap-1.5">
        {stages.map((s, i) => (
          <div key={s} className="flex flex-1 flex-col gap-1">
            <div className={cx("h-1 rounded-full transition-colors duration-[360ms]", i <= idx ? "bg-action" : "bg-[var(--tvy-color-chart-track)]")} />
            <span className={cx("tvy-micro", i <= idx ? "text-ink-2" : "text-ink-3")}>{s}</span>
          </div>
        ))}
      </div>
      <p className="tvy-mono-s text-ink-3">{confirmations}/{required} confirmations</p>
    </div>
  );
}

/* ============================== PROOF RELAY ================================ */

export function ProofRelayTimeline({ stages }: { stages: Array<{ id: string; label: string; state: "sealed" | "open" | "pending"; ref?: string; at?: string }> }) {
  return (
    <div className="flex flex-col gap-3" aria-label="Proof Relay">
      <div className="flex items-center gap-2">
        <RelayGlyph glyph="relay-core" size={18} animated className="text-accent-text" />
        <h3 className="tvy-label text-ink-2">Proof Relay — evidence-linked action chain</h3>
      </div>
      <ol className="flex flex-col">
        {stages.map((s, i) => (
          <li key={s.id} className="relative flex gap-3 pb-4 last:pb-0">
            {i < stages.length - 1 && <span aria-hidden className="absolute left-[9px] top-5 h-full w-px bg-[var(--tvy-color-border-divider)]" />}
            <span className={cx(
              "z-10 flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full border-2",
              s.state === "sealed" ? "border-ok bg-ok-bg text-ok" : s.state === "pending" ? "border-warn bg-warn-bg text-warn" : "border-line-strong bg-panel text-ink-3"
            )}>
              <TavyraIcon name={s.state === "sealed" ? "chain-confirm" : s.state === "pending" ? "sys-dot-warn" : "evidence-chain"} size={10} />
            </span>
            <div className="min-w-0 flex-1 pb-0.5">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <p className={cx("text-[13px]", s.state === "open" ? "font-medium text-ink" : "text-ink-2")}>{s.label}</p>
                <TvBadge tone={s.state === "sealed" ? "success" : s.state === "pending" ? "pending" : "neutral"} mono>{s.state}</TvBadge>
              </div>
              {(s.at || s.ref) && <p className="tvy-mono-s mt-0.5 text-ink-3">{[s.ref, s.at].filter(Boolean).join(" · ")}</p>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export { EmptyState };
