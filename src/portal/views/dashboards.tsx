"use client";
/**
 * TAVYRA — role-aware command overviews and the account surface.
 *
 * One dashboard per role; the shell mounts exactly the one matching the
 * session role. Every surface reads from the labelled synthetic demonstration
 * dataset — production deployments bind the same components to live records.
 */
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ChartPanel } from "@tavyra/charts/ChartPanel";
import {
  MetricCard, DataGrid, Timeline, TrendIndicator, type GridColumn, type Metric,
} from "@tavyra/components/data";
import {
  ActionApprovalPanel, AgentIdentityCard, ProofAnchorCard, FinalityIndicator, ChainIdentity,
  ResolutionCard, ConnectorCard, VerificationReceipt, IntegrationStatus, AgentTaskPanel,
} from "@tavyra/components/domain";
import { AgentExecutionTrace } from "@tavyra/components/domain";
import { TvBadge, TvButton, TvCard, TvSwitch, TvSegmented, EmptyState, cx } from "@tavyra/components/primitives";
import { TavyraIcon } from "@tavyra/icons";
import { RelayGlyph } from "@tavyra/glyphs";
import { useTavyraPrefs, THEME_LABELS } from "@tavyra/theme";
import { useToast } from "@tavyra/components/overlays";
import { useHaptics } from "@tavyra/haptics";
import {
  DEMO_DATA_LABEL, DEMO_DATA_NOTE, DEMO_AGENTS, DEMO_CASES, DEMO_CONNECTORS, DEMO_PROOF_BATCHES,
  DEMO_TREND, DEMO_CATEGORY_LOAD, DEMO_TIMELINE, DEMO_TRACE,
} from "@/lib/demo-data";
import {
  useSession, ROLE_META, ROLE_PERMISSIONS, PERMISSION_LABELS, type TavyraPermission,
} from "@/lib/rbac";
import { listMemberCases, type RegistryCase } from "@/lib/cases-store";
import { DemoCountdown, UpsellCard } from "@tavyra/patterns/gating";
import { TourChecklist, MemberChecklist } from "./checklist";
import type { TavyraThemeName } from "@tavyra/generated/tokens";

const VIEW_IN = { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.24, ease: [0, 0, 0.2, 1] as const } };

function DashFrame({ children }: { children: React.ReactNode }) {
  const { motionEnabled } = useTavyraPrefs();
  return <motion.div {...(motionEnabled ? VIEW_IN : { initial: false, animate: { opacity: 1, y: 0 }, transition: { duration: 0 } })} className="flex flex-col gap-8">{children}</motion.div>;
}

/** Honest synthetic-data banner shared by every role surface. */
function DemoBanner() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--tvy-radius-md)] border border-warn-line bg-warn-bg px-4 py-2.5">
      <div className="flex items-center gap-2.5">
        <TvBadge tone="warning" dot>{DEMO_DATA_LABEL}</TvBadge>
        <p className="text-[12.5px] text-ink">{DEMO_DATA_NOTE}</p>
      </div>
    </div>
  );
}

/** Role header — the one line that tells any operator where they are and why. */
function RoleHeader({ role }: { role: keyof typeof ROLE_META }) {
  const meta = ROLE_META[role];
  return (
    <header className="flex flex-wrap items-center gap-4">
      <span className="flex h-12 w-12 items-center justify-center rounded-full border border-line bg-panel text-accent-text">
        <RelayGlyph glyph={meta.glyph} size={26} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="tvy-micro text-ink-3">{meta.title.toUpperCase()} · {ROLE_META[role].homeLabel.toUpperCase()}</p>
        <h1 className="tvy-h2 text-ink">{meta.homeLabel}</h1>
        <p className="tvy-body-s mt-1 max-w-[72ch] text-ink-2">{meta.summary}</p>
      </div>
      <TvBadge tone={role === "admin" ? "accent" : role === "viewer" ? "neutral" : "info"} icon="sec-shield">
        {meta.name.toLowerCase()} role
      </TvBadge>
    </header>
  );
}

/* ============================== ADMIN · COMMAND ============================== */

const ADMIN_METRICS: Metric[] = [
  { label: "Open approvals", value: "9", delta: { value: -12, period: "prev week" }, icon: "gov-approval", hint: "Consequential actions awaiting human authorization" },
  { label: "Integration alerts", value: "2", icon: "int-plug", tone: "warning" as const, hint: "1 degraded connector · 1 credential rotation" },
  { label: "Chain confirmations", value: "15", delta: { value: 8, period: "prev 24h" }, icon: "chain-block", hint: "Checkpointed proof batches on the relay chain" },
  { label: "Active identities", value: "12", delta: { value: 0, period: "prev week" }, icon: "sec-shield", hint: "Demo directory — 4 roles in use" },
];

export function AdminDashboard({ onNavigate }: { onNavigate: (id: string) => void }) {
  const { push } = useToast();
  const { haptic } = useHaptics();
  const [approvalsOpen, setApprovalsOpen] = useState(1);

  return (
    <DashFrame>
      <RoleHeader role="admin" />
      <DemoBanner />

      <section aria-label="Command metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {ADMIN_METRICS.map((m) => <MetricCard key={m.label} metric={m} />)}
      </section>

      {/* Integrity + governance */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <TvCard elevation="low" className="flex flex-col gap-4">
          <h3 className="tvy-h4">Platform integrity</h3>
          <ChainIdentity chain="ethereum" address="0x7c41…9b2e · Sepolia testnet (demo)" protocol="Proof Relay v2" />
          <FinalityIndicator state="confirmed" confirmations={15} required={24} />
          <div className="flex flex-col gap-2.5">
            {DEMO_PROOF_BATCHES.slice(0, 2).map((b) => (
              <ProofAnchorCard key={b.batch} batch={b.batch} chain={b.chain} txHash={b.txHash} state={b.state} confirmations={b.confirmations} finality={b.finality} />
            ))}
          </div>
        </TvCard>

        <TvCard elevation="medium" className="flex flex-col gap-5 xl:col-span-2" padding="p-6">
          <div className="flex items-center justify-between gap-3">
            <h3 className="tvy-h4">Governance queue</h3>
            <TvBadge tone="pending" dot>{approvalsOpen} awaiting authorization</TvBadge>
          </div>
          {approvalsOpen > 0 ? (
            <ActionApprovalPanel
              request={{
                id: "ACT-5507",
                action: "Create external work order — drainage repair",
                requestedBy: "ATLAS",
                glyph: "atlas",
                risk: "high",
                policy: "policy.work_order.external.v3",
                evidenceRefs: ["EVD-881", "EVD-882", "ASM-3301", "RTE-2210"],
                reversible: false,
                summary: "Creates an authorized work order in the connected maintenance system (demo connector). Execution is idempotent; the external reference links back to this case and STEWARD monitors completion.",
                requestedAt: "12:15",
              }}
              onApprove={() => { setApprovalsOpen(0); haptic("criticalConfirmation"); push({ title: "Synthetic decision recorded", body: "Demo approval saved in this screen only; no external action was executed. Use Live case operations for persisted decisions.", tone: "info" }); }}
              onReject={() => { setApprovalsOpen(0); push({ title: "Action rejected", body: "ATLAS will prepare a revised proposal.", tone: "info" }); }}
              onModify={() => push({ title: "Modification requested", body: "The proposal returned to ATLAS with operator notes.", tone: "info" })}
            />
          ) : (
            <EmptyState
              icon="gov-approval"
              title="Approval queue is clear"
              body="New consequential proposals appear here with their full evidence and policy basis."
            />
          )}
          <AgentTaskPanel
            glyph="atlas"
            agent="ATLAS"
            task="Prepare work-order proposal"
            stages={["Verify evidence", "Resolve jurisdiction", "Draft proposal", "Policy check", "Human approval"]}
            currentStage={4}
            approvalNeeded={approvalsOpen > 0}
          />
        </TvCard>
      </section>

      {/* Events + fleet */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Recent system events</h3>
          <Timeline events={DEMO_TIMELINE} />
        </TvCard>
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Agent fleet health</h3>
          <div className="tvy-scrollbox flex max-h-[320px] flex-col gap-2.5 pr-1">
            {DEMO_AGENTS.map((a) => (
              <AgentIdentityCard key={a.id} glyph={a.glyph} name={a.name} role={a.role} status={a.status} activeRuns={a.activeRuns} queue={a.queue} avgDuration={a.avgDuration} successRate={a.successRate} />
            ))}
          </div>
        </TvCard>
      </section>

      {/* Administration shortcuts */}
      <section aria-label="Administration" className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          { id: "workflow", icon: "ops-task-checks", title: "Relay Workspace", body: "SLA triage queue, assignments, comments, evidence, policy simulation and printable dossiers." },
          { id: "admin/access", icon: "gov-hierarchy", title: "Access control", body: "Identity directory and the role × permission matrix — the RBAC contract." },
          { id: "admin/assets", icon: "evidence-seal", title: "Asset registry", body: "Provenance ledger for every original brand and interface asset." },
        ].map((q) => (
          <TvCard key={q.id} as="article" elevation="low" padding="p-5" className="group flex flex-col gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-[var(--tvy-radius-lg)] border border-line bg-[var(--tvy-color-surface-workspace)] text-accent-text">
              <TavyraIcon name={q.icon} size={20} />
            </span>
            <div className="flex flex-col gap-1">
              <p className="tvy-label text-ink">{q.title}</p>
              <p className="tvy-body-s text-ink-2">{q.body}</p>
            </div>
            <div>
              <TvButton variant="secondary" size="sm" iconEnd="nav-route" onClick={() => onNavigate(q.id)}>Open</TvButton>
            </div>
          </TvCard>
        ))}
      </section>
    </DashFrame>
  );
}

/* =============================== DEMO · EXPLORER TOUR =============================== */

const TOUR_HIGHLIGHTS = [
  {
    id: "relay3d", icon: "geo-globe", title: "Living Relay 3D",
    body: "The signature engine — procedural topographic globe with instanced data nodes and flow-shader pathways. What you see is the loaded dataset.",
    unlocked: true,
  },
  {
    id: "transparency", icon: "sec-shield-check", title: "Public transparency ledger",
    body: "Verified resolutions, explicit finality and honest service states — the public record the platform publishes.",
    unlocked: true,
  },
  {
    id: "accessibility", icon: "a11y-focus", title: "Accessibility statement",
    body: "WCAG 2.2 AA contrast, complete keyboard paths and a non-3D alternative for every spatial visualization.",
    unlocked: true,
  },
  {
    id: "operations", icon: "ops-clipboard", title: "Operations workspace",
    body: "The full relay composition — cases, approvals, execution traces and connector supervision.",
    unlocked: false,
  },
  {
    id: "proof", icon: "chain-merkle", title: "Proof ledger & integrations",
    body: "Chain anchors, Merkle commitments, connector health and the webhook inspector.",
    unlocked: false,
  },
  {
    id: "analytics", icon: "ana-trend", title: "Outcome analytics",
    body: "Verification quality, throughput and case-mix intelligence over anchored records.",
    unlocked: false,
  },
];

export function TourDashboard({ onNavigate }: { onNavigate: (id: string) => void }) {
  const { session, startTour } = useSession();
  const { push } = useToast();

  return (
    <DashFrame>
      <RoleHeader role="demo" />
      <DemoBanner />

      {/* Tour status strip */}
      <TvCard elevation="medium" padding="p-6" className="tvy-mat-atmos flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <TavyraIcon name="a11y-focus" size={18} className="text-accent-text" />
            <h3 className="tvy-h4">Guided tour in progress</h3>
          </div>
          {session && <DemoCountdown expiresAt={session.expiresAt} />}
        </div>
        <p className="tvy-body-s max-w-[86ch] leading-[1.6] text-ink-2">
          You are inside the real platform, read-only, with synthetic demonstration data. The tour shows the
          shape of the work: how signals become cases, how agents execute under policy, and how proof is
          anchored. Surfaces outside the tour are explained, never revealed — and a free account unlocks them.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <TvBadge tone="success" icon="sys-dot-ok">3 surfaces unlocked</TvBadge>
          <TvBadge tone="neutral" icon="sec-lock">6 surfaces behind signup</TvBadge>
          <TvBadge tone="info" icon="a11y-motion">read-only · nothing you touch changes records</TvBadge>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <TvButton variant="primary" icon="sec-shield" onClick={() => onNavigate("signup")}>Create free account</TvButton>
          <TvButton variant="secondary" icon="a11y-focus" onClick={() => onNavigate("relay3d")}>Open the Living Relay</TvButton>
          <TvButton variant="ghost" icon="nav-compass" onClick={() => onNavigate("landing")}>Back to platform home</TvButton>
        </div>
      </TvCard>

      {/* Live tour-progress checklist — every step ticks off as it happens */}
      <TourChecklist onNavigate={onNavigate} />

      {/* Tour map */}
      <section aria-label="Tour map" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {TOUR_HIGHLIGHTS.map((h) => (
          <TvCard key={h.id} as="article" elevation={h.unlocked ? "medium" : "low"} padding="p-5" className={cx("group flex flex-col gap-3", !h.unlocked && "border-dashed")}>
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-[var(--tvy-radius-lg)] border border-line bg-[var(--tvy-color-surface-workspace)] text-accent-text">
                <TavyraIcon name={h.icon} size={20} />
              </span>
              {h.unlocked
                ? <TvBadge tone="success" icon="sys-dot-ok">unlocked</TvBadge>
                : <TvBadge tone="neutral" icon="sec-lock">signup</TvBadge>}
            </div>
            <div className="flex flex-col gap-1">
              <p className="tvy-label text-ink">{h.title}</p>
              <p className="tvy-body-s leading-[1.55] text-ink-2">{h.body}</p>
            </div>
            <div className="mt-auto">
              <TvButton
                variant={h.unlocked ? "secondary" : "ghost"}
                size="sm"
                iconEnd={h.unlocked ? "nav-route" : "sec-lock"}
                onClick={() => onNavigate(h.id)}
              >
                {h.unlocked ? "Open now" : "Preview gate"}
              </TvButton>
            </div>
          </TvCard>
        ))}
      </section>

      {/* Upgrade path */}
      <UpsellCard target="member" onCreateAccount={() => onNavigate("signup")} />

      {/* Restart affordance */}
      <div className="flex flex-wrap items-center gap-2.5">
        <TvButton variant="ghost" size="sm" icon="int-sync" onClick={() => { void startTour().then(() => push({ title: "Tour restarted", body: "A fresh 20-minute Explorer session has started.", tone: "info" })).catch((error: unknown) => push({ title: "Could not restart tour", body: error instanceof Error ? error.message : "Try again shortly.", tone: "danger" })); }}>
          Restart the tour clock
        </TvButton>
        <p className="tvy-micro text-ink-3">Explorer sessions expire after 20 minutes. Preferences stay on this device.</p>
      </div>
    </DashFrame>
  );
}

/* ============================== MEMBER · CONTRIBUTOR ============================== */

function MemberMetrics() {
  const [cases, setCases] = useState<RegistryCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    listMemberCases(controller.signal)
      .then((rows) => { if (!controller.signal.aborted) setCases(rows); })
      .catch(() => { if (!controller.signal.aborted) setError(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  const metrics = [
    { label: "Signals submitted", value: String(cases.length), icon: "evidence-scan" },
    { label: "Active cases", value: String(cases.filter((caseRecord) => caseRecord.stage !== "resolved").length), icon: "ops-clipboard" },
    { label: "In evidence review", value: String(cases.filter((caseRecord) => caseRecord.stage === "evidence-review").length), icon: "gov-approval" },
    { label: "Verified resolutions", value: String(cases.filter((caseRecord) => caseRecord.stage === "resolved").length), icon: "chain-confirm" },
  ];

  return (
    <section aria-label="Live contributor metrics" className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => <MetricCard key={metric.label} metric={metric} loading={loading} />)}
      </div>
      {error && <p role="alert" className="text-[12.5px] text-crit">Live metrics are unavailable — open the case directory to retry.</p>}
    </section>
  );
}

function EmailVerificationBanner() {
  const { user, requestEmailLink } = useSession();
  const { push } = useToast();
  const [pending, setPending] = useState(false);
  if (!user?.registered || user.emailVerified) return null;

  const resend = async () => {
    setPending(true);
    try {
      await requestEmailLink("verify", user.email);
      push({ title: "Verification email sent", body: `A fresh 30-minute secure link was sent to ${user.email}.`, tone: "success" });
    } catch (error) {
      push({ title: "Email not sent", body: error instanceof Error ? error.message : "Try again shortly.", tone: "danger" });
    } finally {
      setPending(false);
    }
  };

  return (
    <TvCard elevation="medium" padding="p-5" className="flex flex-wrap items-center justify-between gap-4 border-warn-line bg-warn-bg">
      <div className="min-w-0">
        <h2 className="tvy-h4 text-ink">Verify your email to submit signals</h2>
        <p className="tvy-body-s mt-1 text-ink-2">Your account is ready. Confirm {user.email} to activate intake and secure account recovery.</p>
      </div>
      <TvButton variant="primary" icon="comm-message" loading={pending} disabled={pending} onClick={() => void resend()}>Resend verification email</TvButton>
    </TvCard>
  );
}

export function MemberDashboard({ onNavigate }: { onNavigate: (id: string) => void }) {
  return (
    <DashFrame>
      <RoleHeader role="member" />
      <EmailVerificationBanner />
      <MemberMetrics />

      {/* Primary actions */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[
          { id: "intake", icon: "evidence-scan", title: "Submit a signal", body: "The governed intake console — channel-typed, normalized by SERA, queued for review." },
          { id: "cases", icon: "ops-clipboard", title: "Case directory", body: "Follow any case end to end: history, evidence, custody chain and published resolution." },
          { id: "relay3d", icon: "geo-globe", title: "Living Relay 3D", body: "The signature engine — the loaded dataset rendered as a mineral globe." },
        ].map((q) => (
          <TvCard key={q.id} as="article" elevation="low" padding="p-5" className="group flex flex-col gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-[var(--tvy-radius-lg)] border border-line bg-[var(--tvy-color-surface-workspace)] text-accent-text">
              <TavyraIcon name={q.icon} size={20} />
            </span>
            <div className="flex flex-col gap-1">
              <p className="tvy-label text-ink">{q.title}</p>
              <p className="tvy-body-s text-ink-2">{q.body}</p>
            </div>
            <div className="mt-auto">
              <TvButton variant="secondary" size="sm" iconEnd="nav-route" onClick={() => onNavigate(q.id)}>Open</TvButton>
            </div>
          </TvCard>
        ))}
      </section>

      {/* Activity + transparency */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Relay activity</h3>
          <Timeline events={DEMO_TIMELINE} />
        </TvCard>
        <div className="flex flex-col gap-4">
          <TvCard elevation="low" padding="p-5" className="flex flex-col gap-3">
            <div className="flex items-center gap-2.5">
              <TavyraIcon name="sec-shield-check" size={18} className="text-success" />
              <h3 className="tvy-h4">Your contributor reach</h3>
            </div>
            <p className="tvy-body-s leading-[1.6] text-ink-2">
              As a Contributor you can submit signals and follow their full life cycle — intake normalization,
              evidence review, jurisdiction resolution and published resolution. Approvals and connector
              execution stay with institutional roles.
            </p>
            <div className="flex flex-wrap gap-2">
              <TvBadge tone="success" icon="sys-dot-ok">intake + cases + relay</TvBadge>
              <TvBadge tone="neutral" icon="sec-lock">operations reserved</TvBadge>
            </div>
            <TvButton variant="secondary" size="sm" icon="sec-shield-check" onClick={() => onNavigate("transparency")}>Open the public ledger</TvButton>
          </TvCard>
          <UpsellCard target="institutional" compact onExploreIdentities={() => onNavigate("auth")} />
        </div>
      </section>
    </DashFrame>
  );
}

/* ============================ OPERATOR · OPERATIONS ============================ */

export function OperatorDashboard({ onNavigate }: { onNavigate: (id: string) => void }) {
  const { push } = useToast();
  const { haptic } = useHaptics();
  const [approvalsOpen, setApprovalsOpen] = useState(1);

  return (
    <DashFrame>
      <RoleHeader role="operator" />
      <DemoBanner />

      <section aria-label="Operations metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Active cases", value: "47", delta: { value: 6, period: "prev week" }, icon: "ops-clipboard" },
          { label: "Awaiting approval", value: "9", delta: { value: -12, period: "prev week" }, icon: "gov-approval" },
          { label: "In progress", value: "21", delta: { value: 4, period: "prev week" }, icon: "ops-progress" },
          { label: "Verified resolutions", value: "132", delta: { value: 18, period: "prev week" }, icon: "chain-confirm" },
        ].map((m) => <MetricCard key={m.label} metric={m} />)}
      </section>

      {/* Approvals + execution */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <TvCard elevation="medium" className="flex flex-col gap-5" padding="p-6">
          <div className="flex items-center justify-between gap-3">
            <h3 className="tvy-h4">Approval queue</h3>
            <TvBadge tone="pending" dot>highest priority</TvBadge>
          </div>
          {approvalsOpen > 0 ? (
            <ActionApprovalPanel
              request={{
                id: "ACT-5507",
                action: "Create external work order — drainage repair",
                requestedBy: "ATLAS",
                glyph: "atlas",
                risk: "high",
                policy: "policy.work_order.external.v3",
                evidenceRefs: ["EVD-881", "EVD-882", "ASM-3301", "RTE-2210"],
                reversible: false,
                summary: "Creates an authorized work order in the connected maintenance system (demo connector). Execution is idempotent; the external reference links back to this case and STEWARD monitors completion.",
                requestedAt: "12:15",
              }}
              onApprove={() => { setApprovalsOpen(0); haptic("criticalConfirmation"); push({ title: "Synthetic decision recorded", body: "Demo approval saved in this screen only; no external action was executed. Use Live case operations for persisted decisions.", tone: "info" }); }}
              onReject={() => { setApprovalsOpen(0); push({ title: "Action rejected", body: "ATLAS will prepare a revised proposal.", tone: "info" }); }}
              onModify={() => push({ title: "Modification requested", body: "The proposal returned to ATLAS with operator notes.", tone: "info" })}
            />
          ) : (
            <EmptyState icon="gov-approval" title="Approval queue is clear" body="New consequential proposals appear here with their full evidence and policy basis." />
          )}
        </TvCard>

        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Agent execution — case TAV-2026-0412</h3>
          <AgentExecutionTrace steps={DEMO_TRACE} />
          <AgentTaskPanel
            glyph="atlas"
            agent="ATLAS"
            task="Prepare work-order proposal"
            stages={["Verify evidence", "Resolve jurisdiction", "Draft proposal", "Policy check", "Human approval"]}
            currentStage={4}
            approvalNeeded={approvalsOpen > 0}
          />
        </TvCard>
      </section>

      {/* Fleet + connectors */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Agent network</h3>
          <div className="tvy-scrollbox flex max-h-[300px] flex-col gap-2.5 pr-1">
            {DEMO_AGENTS.slice(0, 4).map((a) => (
              <AgentIdentityCard key={a.id} glyph={a.glyph} name={a.name} role={a.role} status={a.status} activeRuns={a.activeRuns} queue={a.queue} avgDuration={a.avgDuration} successRate={a.successRate} />
            ))}
          </div>
        </TvCard>
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Connector health</h3>
          <div className="flex flex-col gap-2.5">
            {DEMO_CONNECTORS.map((c) => <ConnectorCard key={c.name} {...c} />)}
          </div>
        </TvCard>
      </section>

      <div className="flex flex-wrap items-center gap-2.5">
        <TvButton variant="primary" icon="ops-task-checks" onClick={() => onNavigate("workflow")}>Open the Relay Workspace</TvButton>
        <TvButton variant="secondary" icon="ops-clipboard" onClick={() => onNavigate("operations")}>Open the full operations workspace</TvButton>
        <TvButton variant="ghost" icon="geo-globe" onClick={() => onNavigate("relay3d")}>Living Relay 3D</TvButton>
      </div>
    </DashFrame>
  );
}

/* ============================= ANALYST · ANALYTICS ============================= */

const ANALYST_METRICS: Metric[] = [
  { label: "Verification rate", value: "92%", delta: { value: 4, period: "prev week" }, icon: "evidence-fingerprint", hint: "Share of resolutions passing VERA review" },
  { label: "Resolution throughput", value: "36/wk", delta: { value: 12, period: "prev week" }, icon: "chain-confirm" },
  { label: "Median verification time", value: "3.1s", delta: { value: -6, period: "prev week" }, icon: "int-sync", hint: "Agent assessment latency, p50" },
  { label: "Evidence acceptance", value: "89%", delta: { value: 2, period: "prev week" }, icon: "evidence-scan" },
];

export function AnalystDashboard() {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const cols: GridColumn<(typeof DEMO_CASES)[number]>[] = [
    { key: "ref", header: "Reference", render: (r) => <span className="tvy-mono-s text-ink">{r.ref}</span>, sortValue: (r) => r.ref },
    { key: "title", header: "Case", render: (r) => <span className="text-ink-2">{r.title}</span> },
    { key: "category", header: "Category", render: (r) => <span className="text-ink-2">{r.category}</span> },
    { key: "priority", header: "Priority", render: (r) => <TvBadge tone={r.priority === "critical" ? "danger" : r.priority === "elevated" ? "warning" : "neutral"} dot={r.priority !== "routine"}>{r.priority}</TvBadge> },
    { key: "confidence", header: "Confidence", render: (r) => <span className="tvy-num text-ink">{Math.round(r.confidence * 100)}%</span>, sortValue: (r) => r.confidence },
  ];

  return (
    <DashFrame>
      <RoleHeader role="analyst" />
      <DemoBanner />

      <section aria-label="Analytics metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {ANALYST_METRICS.map((m) => <MetricCard key={m.label} metric={m} />)}
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartPanel title="Reports vs verified resolutions" description="Weekly trend (demo)" series={DEMO_TREND} xKey="week" yKeys={["reports", "resolutions"]} />
        <ChartPanel title="Case load by category" description="Distribution (demo)" series={DEMO_CATEGORY_LOAD} xKey="category" yKeys={["cases"]} kind="bar" />
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <TvCard elevation="low" className="flex flex-col gap-3 xl:col-span-2">
          <h3 className="tvy-h4">Case directory</h3>
          <DataGrid
            ariaLabel="Case directory"
            caption="Synthetic case directory (read-only)"
            columns={cols}
            rows={DEMO_CASES}
            density="compact"
            onRowClick={(r) => setSelectedId(r.id)}
            selectedId={selectedId ?? undefined}
            empty={{ title: "No cases match" }}
          />
        </TvCard>
        <div className="flex flex-col gap-4">
          <TvCard elevation="low" className="flex flex-col gap-3">
            <h3 className="tvy-h4">Verification receipt</h3>
            <VerificationReceipt id="ASM-3301" verifiedAt="12:07" verifier="VERA" method="provenance cross-check" result="passed" />
            <VerificationReceipt id="ASM-3297" verifiedAt="11:42" verifier="VERA" method="duplicate resistance" result="passed" />
          </TvCard>
          <TvCard elevation="low" className="flex flex-col gap-3">
            <h3 className="tvy-h4">Throughput trend</h3>
            <TrendIndicator value={18} period="verified resolutions vs previous week" />
          </TvCard>
        </div>
      </section>
    </DashFrame>
  );
}

/* ============================ VIEWER · TRANSPARENCY ============================ */

export function ViewerDashboard({ onNavigate }: { onNavigate: (id: string) => void }) {
  const resolutions = DEMO_CASES.filter((c) => c.status.toLowerCase().includes("resolved"));

  return (
    <DashFrame>
      <RoleHeader role="viewer" />
      <DemoBanner />

      {/* What the observer role can see */}
      <TvCard elevation="medium" padding="p-6" className="tvy-mat-atmos flex flex-col gap-3">
        <div className="flex items-center gap-2.5">
          <TavyraIcon name="sec-shield-check" size={18} className="text-success" />
          <h3 className="tvy-h4">What this overview shows</h3>
        </div>
        <p className="tvy-body-s max-w-[80ch] leading-[1.6] text-ink-2">
          Public transparency is a product surface, not a courtesy. Resolutions are published only once
          their evidence chain is anchored and verified; operational internals — agent queues, connector
          credentials, case workflows — remain private to authorized roles. Nothing here is editable;
          corrections enter the relay as new evidence, never as silent rewrites.
        </p>
        <div className="flex flex-wrap gap-2">
          <TvBadge tone="success" icon="chain-confirm">verified resolutions only</TvBadge>
          <TvBadge tone="info" icon="evidence-chain">finality states are explicit</TvBadge>
          <TvBadge tone="neutral" icon="sec-lock">operational internals excluded</TvBadge>
        </div>
      </TvCard>

      {/* Published resolutions */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {resolutions.length > 0 ? (
          resolutions.map((c) => (
            <ResolutionCard
              key={c.id}
              caseRef={c.ref}
              verifiedBy="VERA + operator"
              outcome={c.status.toLowerCase().includes("pending") ? "pending" : "verified"}
              verifiedAt={c.updatedAt}
              notes={`Category: ${c.category.toLowerCase()} · location withheld for privacy · confidence ${Math.round(c.confidence * 100)}%.`}
            />
          ))
        ) : (
          <EmptyState icon="note-inbox" title="No published resolutions yet" body="Resolutions appear here after verification completes." />
        )}
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Proof anchoring</h3>
          <FinalityIndicator state="confirmed" confirmations={15} required={24} />
          {DEMO_PROOF_BATCHES.slice(0, 1).map((b) => (
            <ProofAnchorCard key={b.batch} batch={b.batch} chain={b.chain} txHash={b.txHash} state={b.state} confirmations={b.confirmations} finality={b.finality} />
          ))}
        </TvCard>
      </section>

      {/* Service status — public view of connector states */}
      <TvCard elevation="low" className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="tvy-h4">Service status</h3>
          <TvBadge tone="neutral">public · states only, no internals</TvBadge>
        </div>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {DEMO_CONNECTORS.map((c) => (
            <li key={c.name} className="flex items-center justify-between gap-2 rounded-[var(--tvy-radius-md)] border border-line-subtle bg-[var(--tvy-color-surface-workspace)] px-3 py-2">
              <span className="min-w-0 truncate text-[13px] text-ink-2">{c.name}</span>
              <IntegrationStatus state={c.state} />
            </li>
          ))}
        </ul>
      </TvCard>

      <div className="flex flex-wrap items-center gap-2.5">
        <TvButton variant="secondary" icon="a11y-focus" onClick={() => onNavigate("accessibility")}>Read the accessibility statement</TvButton>
        <TvButton variant="ghost" icon="nav-compass" onClick={() => onNavigate("landing")}>Back to TAVYRA home</TvButton>
      </div>
    </DashFrame>
  );
}

/* ================================= ACCOUNT ================================= */

export function AccountView({ onNavigate }: { onNavigate: (id: string) => void }) {
  const { user, session, signOut, can } = useSession();
  const { theme, setTheme, motion: motionPref, setMotion, haptics, setHaptics } = useTavyraPrefs();
  const { push } = useToast();

  if (!user || !session) return null;
  const meta = ROLE_META[user.role];

  const fmt = (ms: number) => new Date(ms).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

  return (
    <DashFrame>
      {/* Identity */}
      <TvCard elevation="medium" padding="p-6" className="flex flex-col gap-5 md:flex-row md:items-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full border border-line bg-panel text-accent-text">
          <RelayGlyph glyph={user.glyph} size={34} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="tvy-h3 text-ink">{user.name}</h1>
            <TvBadge tone={user.role === "admin" ? "accent" : "info"} icon="sec-shield">{meta.name.toLowerCase()}</TvBadge>
          </div>
          <p className="tvy-body-s mt-1 text-ink-2">{user.title} · {user.org}</p>
          <p className="tvy-mono-s mt-1 text-[12px] text-ink-3">{user.email}</p>
          <p className="tvy-body-s mt-1.5 text-ink-3">{user.focus}</p>
        </div>
        <TvButton variant="danger" size="sm" icon="nav-route" onClick={() => { void signOut().then(() => push({ title: "Session ended", body: "You are signed out. Local preferences remain on this device.", tone: "info" })).catch(() => push({ title: "Sign-out incomplete", body: "The local session ended, but the server could not confirm it.", tone: "danger" })).finally(() => onNavigate("landing")); }}>
          Sign out
        </TvButton>
      </TvCard>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Permission matrix — full model, granted or not */}
        <TvCard elevation="low" className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="tvy-h4">Effective permissions</h3>
            <TvBadge tone="neutral">role: {meta.name.toLowerCase()}</TvBadge>
          </div>
          <p className="tvy-body-s text-ink-2">
            The complete permission model is shown — grants and exclusions. Surfaces outside your grants
            are explained, never revealed.
          </p>
          <ul className="flex flex-col gap-1.5">
            {(Object.keys(PERMISSION_LABELS) as TavyraPermission[]).map((p) => {
              const granted = can(p);
              return (
                <li key={p} className={cx("flex items-center justify-between gap-3 rounded-[var(--tvy-radius-md)] border px-3 py-2", granted ? "border-line-subtle bg-[var(--tvy-color-surface-workspace)]" : "border-dashed border-line-subtle")}>
                  <span className={cx("text-[13px]", granted ? "text-ink" : "text-ink-3")}>{PERMISSION_LABELS[p]}</span>
                  {granted
                    ? <TvBadge tone="success" icon="sys-dot-ok">granted</TvBadge>
                    : <TvBadge tone="neutral" icon="sec-lock">not granted</TvBadge>}
                </li>
              );
            })}
          </ul>
        </TvCard>

        <div className="flex flex-col gap-4">
          {/* Preferences */}
          <TvCard elevation="low" className="flex flex-col gap-4">
            <h3 className="tvy-h4">Interface preferences</h3>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[13px] font-medium text-ink">Operating environment</p>
                <p className="tvy-micro text-ink-3">{THEME_LABELS[theme].name} · {THEME_LABELS[theme].description}</p>
              </div>
              <TvSegmented
                label="Operating environment"
                options={(["abyss", "porcelain", "obsidian"] as TavyraThemeName[]).map((t) => ({ value: t, label: THEME_LABELS[t].name }))}
                value={theme}
                onChange={(t) => setTheme(t)}
              />
            </div>
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-medium text-ink">Interface motion</p>
              <TvSwitch checked={motionPref === "on"} onCheckedChange={(v) => setMotion(v ? "on" : "off")} label="Interface motion" />
            </div>
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-medium text-ink">Haptic feedback</p>
              <TvSwitch checked={haptics === "on"} onCheckedChange={(v) => setHaptics(v ? "on" : "off")} label="Haptic feedback" />
            </div>
          </TvCard>

          {/* Session */}
          <TvCard elevation="low" className="flex flex-col gap-3.5">
            <h3 className="tvy-h4">Session</h3>
            <dl className="flex flex-col gap-2 text-[13px]">
              {[
                ["Provider", session.provider],
                ["Issued", fmt(session.issuedAt)],
                ["Expires", fmt(session.expiresAt)],
                ["Role", `${meta.name} — ${meta.title}`],
              ].map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-4">
                  <dt className="shrink-0 text-ink-3">{k}</dt>
                  <dd className="min-w-0 text-right text-ink-2">{v}</dd>
                </div>
              ))}
            </dl>
          </TvCard>
        </div>
      </div>
    </DashFrame>
  );
}

/* ================================ MOUNTER ================================ */

/** Mounts the dashboard matching the session role. */
export function RoleDashboard({ role, onNavigate }: { role: keyof typeof ROLE_META; onNavigate: (id: string) => void }) {
  switch (role) {
    case "admin": return <AdminDashboard onNavigate={onNavigate} />;
    case "operator": return <OperatorDashboard onNavigate={onNavigate} />;
    case "analyst": return <AnalystDashboard />;
    case "member": return <MemberDashboard onNavigate={onNavigate} />;
    case "viewer": return <ViewerDashboard onNavigate={onNavigate} />;
    case "demo": return <TourDashboard onNavigate={onNavigate} />;
  }
}
