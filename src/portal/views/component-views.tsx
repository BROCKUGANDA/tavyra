"use client";
/**
 * TAVYRA design-system portal — system views:
 * Components · Patterns · Accessibility · Asset Registry
 */
import { useState } from "react";
import { TavyraIcon } from "@tavyra/icons";
import { ERRORS, ErrorState, OfflineNotice, PermissionDeniedPanel, type TavyraErrorCode } from "@tavyra/patterns/errors";
import {
  RelayLoader, EvidenceScan, NetworkSync, GeoTileLoading, AgentActivation,
  ProofConstruction, ChainConfirmation, DataReconciliation, RouteSkeleton, OperationLoader, DelayedShow,
  LoadingContainer,
} from "@tavyra/patterns/loading";
import { LoadingBoundary, NetworkBoundary } from "@tavyra/patterns/boundaries";
import {
  SectionHeading, TvCard, TvButton, TvBadge, TvInput, TvTextarea, TvSelect, TvField, TvSwitch, TvCheckbox,
  TvSkeleton, ConfidenceMeter, TvProgress, EmptyState, TvSegmented, TokenChip, StatusDot, RelayPulse, cx,
} from "@tavyra/components/primitives";
import {
  TvDialog, TvDrawer, TvAlert, useToast, TvLongAction,
} from "@tavyra/components/overlays";
import { ChartPanel } from "@tavyra/charts/ChartPanel";
import {
  MetricCard, DataGrid, Timeline, TrendIndicator, FilterBuilder, EvidenceTable,
  type GridColumn, type EvidenceRow, type FilterRule,
} from "@tavyra/components/data";
import {
  CaseCard, ActionApprovalPanel, ResolutionCard, WorkOrderCard, AgentIdentityCard, AgentExecutionTrace,
  AgentTaskPanel, AgentPermissionPanel, EvidenceCard, ProvenanceTimeline, VerificationReceipt,
  ChainOfCustodyPanel, EvidenceComparison, ConnectorCard, IntegrationStatus, WebhookInspector,
  ChainIdentity, ProofAnchorCard, MerkleProofViewer, TransactionTimeline, FinalityIndicator, ProofRelayTimeline,
  CaseWorkspace, EvidenceViewer, ConnectionWizard, MappingStudio, APIExecutionTrace,
} from "@tavyra/components/domain";
import {
  Breadcrumbs, ContextualNavigation, CommandNavigation, WorkspaceSwitcher,
} from "@tavyra/components/navigation";
import { Sidebar } from "@tavyra/layouts/Sidebar";
import { MobileCaseWorkspace } from "@tavyra/layouts/mobile/MobileCaseWorkspace";
import { MobileApprovalExperience } from "@tavyra/layouts/mobile/MobileApprovalExperience";
import { MobileNotifications } from "@tavyra/layouts/mobile/MobileNotifications";
import { MobileEvidenceCapture } from "@tavyra/layouts/mobile/MobileEvidenceCapture";
import { MobileConnectionMonitor } from "@tavyra/layouts/mobile/MobileConnectionMonitor";
import type { ApprovalRequest } from "@tavyra/components/domain";
import { COMPONENT_CONTRACTS } from "@tavyra/documentation/contracts";
import { ASSET_MANIFEST } from "@/lib/asset-manifest";
import {
  DEMO_AGENTS, DEMO_CASES, DEMO_PROOF_STAGES, DEMO_EVIDENCE, DEMO_CUSTODY, DEMO_TRACE,
  DEMO_CONNECTORS, DEMO_WEBHOOK, DEMO_PROOF_BATCHES, DEMO_MERKLE, DEMO_TREND, DEMO_CATEGORY_LOAD,
  DEMO_TIMELINE, DEMO_METRICS, DEMO_DATA_LABEL, DEMO_DATA_NOTE,
} from "@/lib/demo-data";
import { ViewFrame } from "@tavyra/layouts/ViewFrame";

/* ================================ COMPONENTS ================================ */

type CaseRow = { id: string; ref: string; title: string; status: string; priority: string; evidence: number };

const EVIDENCE_ROWS: EvidenceRow[] = DEMO_EVIDENCE.map((e) => ({
  id: e.id,
  ref: e.id,
  kind: e.kind,
  source: e.source,
  capturedAt: e.capturedAt,
  status: e.status === "verified" ? "verified" : e.status === "unverified" ? "pending" : "failed",
  confidence: "confidence" in e && typeof e.confidence === "number" ? e.confidence : 0.5,
  checksum: e.checksum,
}));

const WIZARD_CONNECTORS = DEMO_CONNECTORS.map((c, i) => ({
  id: `connector-${i}`,
  name: c.name,
  vendor: "Demo vendor",
  category: c.category,
  state: c.state,
}));

const TRACE_STEPS = [
  { id: "s1", label: "Policy check", status: "succeeded" as const, startedAt: "12:15:02", durationMs: 42, receiptId: "RCP-901" },
  { id: "s2", label: "Connector execution", status: "pending" as const, startedAt: "12:15:03", detail: "Awaiting external acknowledgement" },
  { id: "s3", label: "Receipt reconciliation", status: "skipped" as const, startedAt: "—" },
];

export function ComponentsView() {
  const { push } = useToast();
  const [dialog, setDialog] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [tab, setTab] = useState("compose");
  const [filterRules, setFilterRules] = useState<FilterRule[]>([
    { id: "r1", field: "status", operator: "contains", value: "approval" },
  ]);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [contextNav, setContextNav] = useState("summary");
  const [mappingNote, setMappingNote] = useState<string | null>(null);
  const [loadActive, setLoadActive] = useState(false);
  const [loadNote, setLoadNote] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [switchOn, setSwitchOn] = useState(true);
  const [checked, setChecked] = useState(false);
  const [segment, setSegment] = useState<"abyss" | "porcelain">("abyss");

  const rows: CaseRow[] = DEMO_CASES.map((c) => ({ id: c.id, ref: c.ref, title: c.title, status: c.status, priority: c.priority, evidence: c.evidenceCount }));
  const cols: GridColumn<CaseRow>[] = [
    { key: "ref", header: "Reference", render: (r) => <span className="tvy-mono-s text-ink">{r.ref}</span>, sortValue: (r) => r.ref },
    { key: "title", header: "Title", render: (r) => <span className="truncate text-ink-2">{r.title}</span> },
    { key: "status", header: "Status", render: (r) => <TvBadge tone={r.status.includes("approval") ? "pending" : r.status.includes("Resolved") ? "success" : "info"}>{r.status.toLowerCase()}</TvBadge> },
    { key: "prio", header: "Priority", render: (r) => <TvBadge tone={r.priority === "critical" ? "danger" : r.priority === "elevated" ? "warning" : "neutral"}>{r.priority}</TvBadge> },
    { key: "ev", header: "Evidence", align: "right", render: (r) => <span className="tvy-num text-ink-2">{r.evidence}</span>, sortValue: (r) => r.evidence },
  ];

  const request = {
    id: "ACT-5507", action: "Create external work order — drainage repair", requestedBy: "ATLAS",
    glyph: "atlas", risk: "high" as const, policy: "policy.work_order.external.v3",
    evidenceRefs: ["EVD-881", "EVD-882", "ASM-3301", "RTE-2210"], reversible: false,
    summary: "Creates an authorized work order in the connected maintenance system (demo connector). Execution is idempotent; the external reference is linked to the case and monitored by STEWARD.",
    requestedAt: "12:15",
  };

  return (
    <ViewFrame>
      <SectionHeading eyebrow="PRODUCTION LIBRARY" title="Components">
        Every component documents variants, states, responsive behaviour and an accessibility contract.
        Behaviour primitives come from Radix; the visual identity is entirely TAVYRA.
      </SectionHeading>

      {/* Actions */}
      <section className="flex flex-col gap-4">
        <h3 className="tvy-h3">Actions & controls</h3>
        <TvCard elevation="low" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <TvButton variant="primary" icon="gov-approval">Primary</TvButton>
            <TvButton variant="secondary" icon="nav-layers">Secondary</TvButton>
            <TvButton variant="ghost">Ghost</TvButton>
            <TvButton variant="danger" icon="sys-dot-crit">Danger</TvButton>
            <TvButton variant="accentOutline" icon="agent-core">Accent outline</TvButton>
            <TvButton variant="primary" loading>Loading</TvButton>
            <TvButton variant="primary" disabled>Disabled</TvButton>
            <TvButton variant="primary" size="lg" iconEnd="nav-route">Large</TvButton>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <TvSwitch checked={switchOn} onCheckedChange={setSwitchOn} label="Switch" />
            <TvCheckbox checked={checked} onCheckedChange={setChecked} label="Checkbox" />
            <span className="text-[13px] text-ink-2">Switch + checkbox</span>
            <TvSegmented label="Segmented" value={segment} onChange={setSegment} options={[{ value: "abyss", label: "Abyss" }, { value: "porcelain", label: "Porcelain" }]} />
            <TvBadge tone="accent" dot>{segment}</TvBadge>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <TvField label="Case title" hint="required" error={search.length > 0 ? undefined : "A case title is required"}>
              <TvInput invalid={search.length === 0} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="e.g. Flooded access road" />
            </TvField>
            <TvField label="Category" hint="demo">
              <TvSelect defaultValue="flooding">
                <option value="flooding">Flooding</option>
                <option value="water">Water access</option>
                <option value="waste">Waste accumulation</option>
              </TvSelect>
            </TvField>
            <div className="md:col-span-2">
              <TvField label="Description" hint="markdown supported">
                <TvTextarea rows={3} placeholder="Describe the observed situation…" />
              </TvField>
            </div>
          </div>
          <ConfidenceMeter value={0.86} label="VERA assessment confidence" />
          <div className="flex items-center gap-4">
            <TvProgress value={72} label="Upload" />
            <span className="tvy-num text-[12px] text-ink-3">72%</span>
          </div>
        </TvCard>
      </section>

      {/* Feedback */}
      <section className="flex flex-col gap-4">
        <h3 className="tvy-h3">Feedback & overlays</h3>
        <div className="flex flex-wrap gap-2">
          <TvButton variant="secondary" icon="note-bell" onClick={() => push({ title: "Report submitted", body: "Reference TAV-2026-0413 — server accepted.", tone: "success" })}>Toast · success</TvButton>
          <TvButton variant="secondary" icon="sys-dot-warn" onClick={() => push({ title: "Connector degraded", body: "City Works CMMS (demo) is responding slowly; retries scheduled.", tone: "warning" })}>Toast · warning</TvButton>
          <TvButton variant="secondary" onClick={() => setDialog(true)}>Dialog</TvButton>
          <TvButton variant="secondary" onClick={() => setDrawer(true)}>Drawer</TvButton>
          <TvButton variant="secondary" onClick={() => setConfirm(true)}>Confirmation (consequential)</TvButton>
        </div>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <TvAlert tone="info" title="Agent waiting for approval" body="ATLAS prepared a consequential action. Authorization required before execution." />
          <TvAlert tone="warning" title="Integration degraded" body="Field values from this provider may be stale until health recovers." />
          <TvLongAction title="Executing approved work order" stage="Submitted → awaiting external acknowledgement" elapsed="00:04" />
          <OfflineNotice queued={2} onOpenQueue={() => push({ title: "Local queue", body: "2 submissions saved locally pending synchronization.", tone: "info" })} />
        </div>
      </section>

      {/* Data */}
      <section className="flex flex-col gap-4">
        <h3 className="tvy-h3">Data display</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {DEMO_METRICS.map((m) => <MetricCard key={m.label} metric={m} />)}
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ChartPanel title="Reports vs resolutions" description="Weekly operational trend (demo)" series={DEMO_TREND} xKey="week" yKeys={["reports", "resolutions"]} footnote="Accessible data table embedded for every chart." />
          <ChartPanel title="Case load by category" description="Current distribution (demo)" series={DEMO_CATEGORY_LOAD} xKey="category" yKeys={["cases"]} kind="bar" />
        </div>
        <DataGrid ariaLabel="Cases" caption="Demo case directory" columns={cols} rows={rows} density="compact" empty={{ title: "No cases match", body: "Adjust filters to widen the view." }} />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <TvCard elevation="low" className="flex flex-col gap-3"><Timeline events={DEMO_TIMELINE} /></TvCard>
          <div className="flex flex-col gap-3">
            <MetricCard metric={{ label: "Skeleton state", value: "", icon: "sys-dot-info" }} loading />
            <TvCard elevation="low" className="flex flex-col gap-2"><TvSkeleton className="h-4 w-2/3" /><TvSkeleton className="h-4 w-full" /><TvSkeleton className="h-4 w-1/2" /></TvCard>
            <EmptyState icon="note-inbox" title="No evidence attached yet" body="Request or attach evidence to strengthen this case." action={<TvButton variant="secondary" size="sm">Attach evidence</TvButton>} />
          </div>
        </div>
      </section>

      {/* Domain */}
      <section className="flex flex-col gap-4">
        <h3 className="tvy-h3">Domain components — cases · agents · evidence · chain</h3>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="flex flex-col gap-3">
            <CaseCard c={DEMO_CASES[0]} onOpen={() => undefined} selected />
            <ActionApprovalPanel request={request} />
          </div>
          <div className="flex flex-col gap-3">
            <AgentIdentityCard glyph="sera" name="SERA" role="Signal Intake" status="active" activeRuns={2} queue={3} avgDuration="1.8s" successRate={0.94} />
            <AgentExecutionTrace steps={DEMO_TRACE} />
            <AgentPermissionPanel permissions={DEMO_AGENTS[4].permissions} />
          </div>
          <div className="flex flex-col gap-3">
            <EvidenceCard {...DEMO_EVIDENCE[0]} />
            <VerificationReceipt id="VR-3301" verifiedAt="12:07:33Z" verifier="VERA" method="provenance + spatial correlation" result="passed" />
            <ChainOfCustodyPanel steps={DEMO_CUSTODY.slice(0, 3)} />
          </div>
          <div className="flex flex-col gap-3">
            <ProofRelayTimeline stages={DEMO_PROOF_STAGES} />
            <ProofAnchorCard batch={DEMO_PROOF_BATCHES[0].batch} chain={DEMO_PROOF_BATCHES[0].chain} txHash={DEMO_PROOF_BATCHES[0].txHash} state={DEMO_PROOF_BATCHES[0].state} confirmations={DEMO_PROOF_BATCHES[0].confirmations} />
            <FinalityIndicator state="confirmed" confirmations={15} required={24} />
            <MerkleProofViewer root={DEMO_MERKLE.root} leaves={DEMO_MERKLE.leaves} path={DEMO_MERKLE.path} />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <ConnectorCard {...DEMO_CONNECTORS[0]} />
          <WebhookInspector {...DEMO_WEBHOOK} />
          <div className="flex flex-col gap-3">
            <ChainIdentity chain="ethereum" address="0x7c41…9b2e · Sepolia (demo)" protocol="Proof Relay v2" />
            <TransactionTimeline txs={DEMO_PROOF_BATCHES.map((b) => ({ hash: b.txHash ?? "—", kind: b.chain.split(" ")[0], at: "2026-11-25", state: b.state }))} />
            <ResolutionCard caseRef="TAV-2026-0405" verifiedBy="VERA + operator" outcome="verified" verifiedAt="09:47" notes="Resolution photo matches the reported corridor; provenance chain intact." />
            <EvidenceComparison a={{ label: "TAVYRA case", value: "RESOLVED_PENDING_VERIFICATION" }} b={{ label: "External CMMS", value: "WORK_COMPLETED" }} />
          </div>
        </div>
      </section>

      <TvDialog open={dialog} onOpenChange={setDialog} title="Assign case" description="Demonstration dialog — focus is trapped, ESC closes, background is inert."
        footer={<><TvButton variant="ghost" onClick={() => setDialog(false)}>Cancel</TvButton><TvButton variant="primary" onClick={() => { setDialog(false); push({ title: "Case assigned", tone: "success" }); }}>Assign</TvButton></>}>
        <TvField label="Organization"><TvSelect><option>City Works Authority (demo)</option><option>Municipal Services (demo)</option></TvSelect></TvField>
      </TvDialog>
      <TvDialog open={confirm} onOpenChange={setConfirm} title="Confirm consequential action" description="Irreversible external commitment — explicit confirmation required."
        footer={<><TvButton variant="ghost" onClick={() => setConfirm(false)}>Cancel</TvButton><TvButton variant="danger" haptic="criticalConfirmation" onClick={() => { setConfirm(false); push({ title: "Action approved", body: "Execution receipt will be linked to the case.", tone: "success" }); }}>Confirm</TvButton></>}>
        <p className="tvy-body-s text-ink-2">This cannot be undone automatically. A compensation path is defined in the connected system.</p>
      </TvDialog>
      <TvDrawer open={drawer} onOpenChange={setDrawer} title="Notifications">
        <div className="flex flex-col gap-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-start gap-3 rounded-[var(--tvy-radius-md)] border border-line-subtle p-3">
              <StatusDot tone={i === 1 ? "success" : i === 2 ? "pending" : "neutral"} pulse={i === 1} />
              <div><p className="text-[13px] font-medium text-ink">Notification {i}</p><p className="tvy-micro text-ink-3">12:0{i} · opens the correct destination</p></div>
            </div>
          ))}
        </div>
      </TvDrawer>

      {/* Completion components */}
      <section className="flex flex-col gap-4">
        <h3 className="tvy-h3">Completion library — navigation, data, operations, integrations, feedback</h3>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <TvCard elevation="low" className="flex flex-col gap-3">
            <Breadcrumbs crumbs={["Administration", "Design system", "Components"]} />
            <div className="h-px bg-[var(--tvy-color-border-divider)]" />
            <ContextualNavigation
              title="Case sections"
              activeId={contextNav}
              onSelect={setContextNav}
              items={[
                { id: "summary", label: "Summary", icon: "ops-clipboard" },
                { id: "evidence", label: "Evidence", icon: "evidence-scan", badge: "4" },
                { id: "approval", label: "Approval", icon: "gov-approval" },
              ]}
            />
            <div className="h-px bg-[var(--tvy-color-border-divider)]" />
            <div className="flex flex-wrap items-center gap-3">
              <TvButton variant="secondary" size="sm" onClick={() => setWorkspaceOpen((v) => !v)}>Toggle workspace switcher</TvButton>
              <WorkspaceSwitcher
                current="command"
                workspaces={[{ id: "command", label: "Command" }, { id: "operations", label: "Operations" }]}
                open={workspaceOpen}
                setOpen={setWorkspaceOpen}
                onSelect={() => setWorkspaceOpen(false)}
              />
            </div>
            <div className="flex h-48 w-[240px] overflow-hidden rounded-[var(--tvy-radius-md)] border border-line-subtle">
              <Sidebar label="Primary navigation">
                <div className="h-full w-[220px] border-r border-line-subtle bg-workspace">
                  <CommandNavigation
                    sections={[{ id: "demo", label: "Demo", items: [{ id: "one", label: "Overview", icon: "agent-core" }, { id: "two", label: "Cases", icon: "ops-clipboard" }] }]}
                    active="one"
                    onNavigate={() => undefined}
                    collapsed={false}
                    onToggle={() => undefined}
                  />
                </div>
              </Sidebar>
            </div>
          </TvCard>

          <TvCard elevation="low" className="flex flex-col gap-3">
            <FilterBuilder
              fields={[
                { id: "status", label: "Status", type: "select", options: ["approval", "resolved", "review"] },
                { id: "priority", label: "Priority", type: "select", options: ["routine", "elevated", "critical"] },
                { id: "ref", label: "Reference", type: "text" },
              ]}
              rules={filterRules}
              onChange={setFilterRules}
              onApply={() => push({ title: "Filters applied (demo)", body: `${filterRules.length} rule(s) active.`, tone: "info" })}
              onClear={() => setFilterRules([])}
            />
            <EvidenceTable rows={EVIDENCE_ROWS.slice(0, 3)} caption="Evidence register (demo)" />
          </TvCard>

          <TvCard elevation="low" className="flex flex-col gap-3">
            <CaseWorkspace
              caseRef="TAV-2026-0412"
              title="Flooded access road after overnight storm"
              category="Flooding"
              location="Kampala · Nakawa Division"
              priority="critical"
              status="Awaiting approval"
              privacyProtected
            >
              <p className="tvy-body-s text-ink-2">Composed workspace shell — body sections are supplied by the caller.</p>
              <TvButton variant="secondary" size="sm" icon="nav-route" onClick={() => push({ title: "Open mobile workspace (demo)", tone: "info" })}>Open action</TvButton>
            </CaseWorkspace>
            <EvidenceViewer evidence={EVIDENCE_ROWS[0]}>
              <p className="tvy-body-s text-ink-3">Preview slot: media or document renderer supplied by the consumer.</p>
            </EvidenceViewer>
          </TvCard>

          <TvCard elevation="low" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <TvButton variant="secondary" size="sm" icon="int-plug" onClick={() => setWizardOpen(true)}>Open connection wizard</TvButton>
              <IntegrationStatus state="connected" />
            </div>
            <MappingStudio
              connectorName="Municipal GIS (demo)"
              canonicalFields={["kind", "title", "location", "reportedAt"]}
              initialRules={[{ externalField: "issue_title", canonicalField: "title", transform: "direct" }]}
              sampleRecord={{ issue_title: "Flooded access road" }}
              onTest={(record) => setMappingNote(`Dry-run sample: ${JSON.stringify(record)}`)}
              onSave={() => setMappingNote("Mapping profile saved (demo).")}
            />
            {mappingNote && <p role="status" className="tvy-body-s text-ink-2">{mappingNote}</p>}
            <APIExecutionTrace traceId="trace_7f31c2" steps={TRACE_STEPS} />
            <div className="flex flex-wrap items-center gap-2">
              <TvButton variant="secondary" size="sm" onClick={() => { setLoadNote(null); setLoadActive(true); setTimeout(() => { setLoadActive(false); setLoadNote("Operation completed."); }, 900); }}>Start contained load</TvButton>
              {loadNote && <TvBadge tone="success">{loadNote}</TvBadge>}
            </div>
            <LoadingBoundary>
              <LoadingContainer active={loadActive} label="Contained operation" onCancel={() => { setLoadActive(false); setLoadNote("Operation cancelled."); }}>
                <p className="tvy-body-s text-ink-2">Contained content ready.</p>
              </LoadingContainer>
            </LoadingBoundary>
          </TvCard>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h3 className="tvy-h3">Component contracts</h3>
        <p className="tvy-body-s max-w-[76ch] text-ink-2">
          Every component documents props, variants, states, responsive behaviour and its accessibility contract.
        </p>
        <div className="flex flex-col gap-2">
          {COMPONENT_CONTRACTS.map((c) => (
            <details key={c.name} className="rounded-[var(--tvy-radius-md)] border border-line-subtle bg-panel px-3 py-2">
              <summary className="cursor-pointer text-[13px] font-medium text-ink">
                {c.name} <span className="tvy-micro text-ink-3">{c.category}</span>
              </summary>
              <dl className="mt-2 grid grid-cols-1 gap-1.5 text-[12px] md:grid-cols-[160px_1fr]">
                <dt className="tvy-label text-ink-3">Props</dt><dd className="tvy-mono-s break-words text-ink-2">{c.props}</dd>
                <dt className="tvy-label text-ink-3">Variants</dt><dd className="text-ink-2">{c.variants.join(" · ")}</dd>
                <dt className="tvy-label text-ink-3">States</dt><dd className="text-ink-2">{c.states.join(" · ")}</dd>
                <dt className="tvy-label text-ink-3">Responsive</dt><dd className="text-ink-2">{c.responsive}</dd>
                <dt className="tvy-label text-ink-3">Accessibility</dt><dd className="text-ink-2">{c.accessibility}</dd>
              </dl>
            </details>
          ))}
        </div>
      </section>

      <ConnectionWizard
        connectors={WIZARD_CONNECTORS}
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        onComplete={(id, auth) => push({ title: "Connection requested (demo)", body: `${id} · ${auth}`, tone: "success" })}
      />
    </ViewFrame>
  );
}

/* ================================= PATTERNS ================================= */

const MOBILE_APPROVAL_REQUEST: ApprovalRequest = {
  id: "ACT-5507",
  action: "Create external work order — drainage repair",
  requestedBy: "ATLAS",
  glyph: "atlas",
  risk: "high",
  policy: "policy.work_order.external.v3",
  evidenceRefs: ["EVD-881", "EVD-882", "ASM-3301"],
  reversible: false,
  summary: "Creates an authorized work order in the connected maintenance system (demo connector). Execution is idempotent and receipt-tracked.",
  requestedAt: "12:15",
};

const MOBILE_CONNECTORS = [
  { id: "gis", name: "Municipal GIS (demo)", state: "connected" as const, latency: "84ms" },
  { id: "cmms", name: "City Works CMMS (demo)", state: "degraded" as const, latency: "412ms", lastError: "TIMEOUT — retry scheduled, outbox retained" },
  { id: "docs", name: "Document Exchange (demo)", state: "auth_expired" as const, lastError: "AUTH_EXPIRED — credential rotation required" },
];

function NetworkFailDemo({ fail }: { fail: boolean }) {
  if (fail) throw new TypeError("Failed to fetch");
  return <p className="tvy-body-s text-ink-2">Request completed normally — the boundary is idle.</p>;
}

export function PatternsView() {
  const [showDelayed, setShowDelayed] = useState(true);
  const [slowActive, setSlowActive] = useState(false);
  const [slowNote, setSlowNote] = useState<string | null>(null);
  const [timeoutActive, setTimeoutActive] = useState(false);
  const [timeoutAttempt, setTimeoutAttempt] = useState(0);
  const [timeoutNote, setTimeoutNote] = useState<string | null>(null);
  const [boundaryFail, setBoundaryFail] = useState(false);
  const [caseSheetOpen, setCaseSheetOpen] = useState(false);
  const [approvalSheetOpen, setApprovalSheetOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [mobileNote, setMobileNote] = useState<string | null>(null);
  const codes = Object.keys(ERRORS) as TavyraErrorCode[];
  return (
    <ViewFrame>
      <SectionHeading eyebrow="LOADING · ERROR · EMPTY · RESPONSIVE" title="Patterns">
        The loading language communicates the actual operation — never fake percentages. Error states carry
        stable codes, recoverability and support paths. Every pattern is designed for all themes, mobile and reduced motion.
      </SectionHeading>

      <section className="flex flex-col gap-4">
        <h3 className="tvy-h3">Loading language</h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          <TvCard elevation="low" padding="p-5" className="flex flex-col items-center gap-3"><RelayLoader size={56} label="Relay pulse" /><p className="tvy-micro text-ink-3">app + route initialization</p></TvCard>
          <TvCard elevation="low" padding="p-5" className="flex flex-col items-center gap-3"><EvidenceScan /><p className="tvy-micro text-ink-3">evidence assessment</p></TvCard>
          <TvCard elevation="low" padding="p-5" className="flex flex-col items-center gap-3"><NetworkSync /><p className="tvy-micro text-ink-3">network synchronization</p></TvCard>
          <TvCard elevation="low" padding="p-5" className="flex flex-col items-center gap-3"><GeoTileLoading /><p className="tvy-micro text-ink-3">geographic tiles</p></TvCard>
          <TvCard elevation="low" padding="p-5" className="flex flex-col items-center gap-3"><AgentActivation /><p className="tvy-micro text-ink-3">agent activation</p></TvCard>
          <TvCard elevation="low" padding="p-5" className="flex flex-col items-center gap-3"><ProofConstruction /><p className="tvy-micro text-ink-3">proof construction</p></TvCard>
          <TvCard elevation="low" padding="p-5" className="flex flex-col gap-3"><ChainConfirmation confirmations={9} required={24} /><p className="tvy-micro text-ink-3">blockchain confirmation</p></TvCard>
          <TvCard elevation="low" padding="p-5" className="flex flex-col gap-3"><DataReconciliation checked={38} total={52} /><p className="tvy-micro text-ink-3">data reconciliation — real counts only</p></TvCard>
          <TvCard elevation="low" padding="p-5" className="flex flex-col items-center gap-3"><OperationLoader operation="init" /><p className="tvy-micro text-ink-3">stages shown reflect real operations</p></TvCard>
        </div>
        <div className="flex items-center gap-3">
          <TvButton variant="secondary" size="sm" icon={showDelayed ? "sys-pause" : "agent-processing"} onClick={() => setShowDelayed(!showDelayed)}>{showDelayed ? "Hide" : "Show"} delayed loader</TvButton>
          <DelayedShow show={showDelayed} delay={400}><TvBadge tone="info">appears after 400ms — no flicker on fast loads</TvBadge></DelayedShow>
        </div>
        <TvCard elevation="low" padding="p-5"><RouteSkeleton variant="dashboard" /></TvCard>
      </section>

      <section className="flex flex-col gap-4">
        <h3 className="tvy-h3">Branded error codes</h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {codes.map((c) => (
            <div key={c} className="flex flex-col gap-2 rounded-[var(--tvy-radius-md)] border border-line-subtle bg-panel p-3.5">
              <div className="flex items-center gap-2">
                <TvBadge tone={ERRORS[c].tone}>{ERRORS[c].tone}</TvBadge>
                <span className="tvy-mono-s truncate text-[11px] text-ink-2">{c}</span>
              </div>
              <p className="text-[13px] font-semibold text-ink">{ERRORS[c].title}</p>
              <p className="tvy-body-s line-clamp-2 text-ink-3">{ERRORS[c].explanation}</p>
              <div className="flex gap-1.5">
                <TvBadge tone={ERRORS[c].retryable ? "success" : "neutral"}>{ERRORS[c].retryable ? "retryable" : "no auto-retry"}</TvBadge>
                <TvBadge tone="neutral">ref {c.slice(0, 4)}</TvBadge>
              </div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <ErrorState code="EXTERNAL_PROVIDER_UNAVAILABLE" diagnosticRef="req_7f31c2" onRetry={() => undefined} compact />
          <PermissionDeniedPanel permission="evidence.read:sensitive" />
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h3 className="tvy-h3">SSR · CSR · hydration rules</h3>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <TvCard elevation="low" className="flex flex-col gap-2 text-[13px] text-ink-2">
            <h4 className="text-[14px] font-semibold text-ink">Server</h4>
            <p>Root layout and portal shell are server components; this single-route preview hydrates its interactive islands only.</p>
            <p>Theme + motion attributes are written pre-hydration by an inline script — no incorrect-theme flash.</p>
            <p>Browser-only modules (3D, clipboard) load behind explicit client-only boundaries with layout-preserving skeletons.</p>
          </TvCard>
          <TvCard elevation="low" className="flex flex-col gap-2 text-[13px] text-ink-2">
            <h4 className="text-[14px] font-semibold text-ink">Client</h4>
            <p>Interactive maps, 3D scenes, command palette, audio and real-time surfaces render as isolated client islands.</p>
            <p>Deterministic initial markup — no random IDs at render, no Date.now() during render, no window access before mount.</p>
            <p>Hydration mismatches are fixed at the source; blanket suppression is prohibited.</p>
          </TvCard>
        </div>
      </section>
      <section className="flex flex-col gap-4">
        <h3 className="tvy-h3">Loading lifecycle — delayed · timeout · cancellation</h3>
        <TvCard elevation="low" className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            <TvButton variant="secondary" size="sm" onClick={() => { setSlowNote(null); setSlowActive(true); setTimeout(() => { setSlowActive(false); setSlowNote("Operation completed."); }, 1200); }}>Start slow operation</TvButton>
            <TvButton variant="secondary" size="sm" onClick={() => { setTimeoutNote(null); setTimeoutActive(true); setTimeoutAttempt((a) => a + 1); }}>Timeout operation</TvButton>
          </div>
          <LoadingContainer
            active={slowActive}
            label="Slow operation"
            hint="Delayed loader — appears only after 180ms to avoid flicker."
            timeoutMs={10000}
            onCancel={() => { setSlowActive(false); setSlowNote("Operation cancelled."); }}
          >
            <p role="status" className="tvy-body-s text-ink-2">{slowNote ?? "Operation ready."}</p>
          </LoadingContainer>
          <LoadingContainer
            key={`timeout-${timeoutAttempt}`}
            active={timeoutActive}
            label="Timeout operation"
            hint="Times out after 600ms and escalates to a branded error."
            delay={60}
            timeoutMs={600}
            onTimeout={() => setTimeoutNote("Timed out waiting for the external provider.")}
            onRetry={() => setTimeoutAttempt((a) => a + 1)}
            onCancel={() => { setTimeoutActive(false); setTimeoutNote("Timeout operation cancelled."); }}
          >
            <p role="status" className="tvy-body-s text-ink-2">Timeout operation ready.</p>
          </LoadingContainer>
          {timeoutNote && <p role="status" className="tvy-body-s text-ink-3">{timeoutNote}</p>}
        </TvCard>
      </section>

      <section className="flex flex-col gap-4">
        <h3 className="tvy-h3">Network request boundary</h3>
        <TvCard elevation="low" className="flex flex-col gap-3">
          <TvButton variant="secondary" size="sm" onClick={() => setBoundaryFail(true)}>Simulate network failure</TvButton>
          <NetworkBoundary onRetry={() => setBoundaryFail(false)}>
            <NetworkFailDemo fail={boundaryFail} />
          </NetworkBoundary>
        </TvCard>
      </section>

      <section className="flex flex-col gap-4">
        <h3 className="tvy-h3">Dedicated mobile experiences</h3>
        <p className="tvy-body-s max-w-[76ch] text-ink-2">
          Mobile compositions are dedicated surfaces — not shrunk desktop screens. They use full-width sheets,
          safe-area padding and 44px touch targets.
        </p>
        <div className="mx-auto flex w-full max-w-[390px] flex-col gap-3 rounded-[var(--tvy-radius-2xl)] border border-line-subtle bg-[var(--tvy-color-surface-workspace)] p-3">
          <div className="flex flex-wrap gap-2">
            <TvButton variant="secondary" size="sm" onClick={() => setCaseSheetOpen(true)}>Open case workspace</TvButton>
            <TvButton variant="secondary" size="sm" onClick={() => setApprovalSheetOpen(true)}>Open approval</TvButton>
            <TvButton variant="secondary" size="sm" onClick={() => setNotificationsOpen(true)}>Open notifications</TvButton>
          </div>
          {mobileNote && <p role="status" className="tvy-body-s text-ink-2">{mobileNote}</p>}
          <MobileEvidenceCapture onCapture={(file) => setMobileNote(`Captured: ${file.name} (${file.size} bytes). Upload depends on the backend attachment pipeline.`)} />
          <MobileConnectionMonitor connectors={MOBILE_CONNECTORS} onRetry={(id) => setMobileNote(`Retry requested for ${id} (demo — no network call).`)} />
        </div>
      </section>

      <MobileCaseWorkspace open={caseSheetOpen} onOpenChange={setCaseSheetOpen} title="TAV-2026-0412">
        <p className="tvy-mono-s text-ink-3">TAV-2026-0412</p>
        <h3 className="tvy-h3 text-ink">Flooded access road after overnight storm</h3>
        <p className="tvy-body-s text-ink-2">Flooding · Kampala · Nakawa Division</p>
        <div className="flex flex-wrap gap-2">
          <TvBadge tone="danger" dot>critical</TvBadge>
          <TvBadge tone="pending">Awaiting approval</TvBadge>
          <TvBadge tone="accent" icon="sec-shield">privacy protected</TvBadge>
        </div>
        <p className="tvy-body-s text-ink-3">Dedicated full-width mobile case workspace with safe-area padding and Escape-to-close.</p>
      </MobileCaseWorkspace>

      <MobileApprovalExperience
        request={MOBILE_APPROVAL_REQUEST}
        open={approvalSheetOpen}
        onOpenChange={setApprovalSheetOpen}
        onApprove={() => setMobileNote("Approval recorded in the mobile demo.")}
        onReject={() => setMobileNote("Proposal rejected in the mobile demo.")}
        onModify={() => setMobileNote("Modification requested in the mobile demo.")}
      />

      <MobileNotifications
        open={notificationsOpen}
        onOpenChange={setNotificationsOpen}
        notifications={[
          { id: "n1", title: "Evidence verified", body: "VERA verified EVD-881 against the report.", tone: "success", time: "12:07", read: true },
          { id: "n2", title: "Approval required", body: "ATLAS prepared a consequential work-order proposal.", tone: "warning", time: "12:15" },
          { id: "n3", title: "Integration degraded", body: "City Works CMMS (demo) is responding slowly.", tone: "danger", time: "12:20" },
        ]}
      />
    </ViewFrame>
  );
}

/* =============================== ACCESSIBILITY =============================== */

export function AccessibilityView() {
  const { push } = useToast();
  const [announced, setAnnounced] = useState("");
  return (
    <ViewFrame>
      <SectionHeading eyebrow="WCAG 2.2 AA TARGET" title="Accessibility">
        Accessibility is engineered from inception, not audited in afterwards. Keyboard, screen reader,
        contrast, motion and non-colour status communication are contractual properties of the system.
      </SectionHeading>

      <TvCard elevation="low" className="flex flex-col gap-4">
        <h3 className="tvy-h4">Conformance contract</h3>
        <div className="grid grid-cols-1 gap-x-8 gap-y-2 md:grid-cols-2">
          {[
            ["Keyboard", "Every interactive component has defined keyboard behaviour; the command palette, dialogs and drawers manage focus."],
            ["Visible focus", "2px token-driven focus ring with offset — never removed."],
            ["Contrast", "84 audited token pairs across 3 themes pass WCAG 2.2 AA; enforced in the token build."],
            ["Screen readers", "Semantic controls, live-region status announcements, labelled sections and tables."],
            ["Non-colour status", "Status is always icon + text + colour. The three-theme system includes a high-contrast command mode."],
            ["Reduced motion", "OS preference honoured plus a user-controlled setting; static 3D alternative."],
            ["Touch targets", "44px minimum pointer targets on mobile."],
            ["3D alternatives", "The Living Relay always ships an accessible dataset table; the scene is never essential."],
          ].map(([t, d]) => (
            <div key={t} className="flex gap-3 border-b border-line-subtle py-2">
              <span className="mt-0.5 text-ok"><TavyraIconCheck /></span>
              <div><p className="text-[13px] font-semibold text-ink">{t}</p><p className="tvy-body-s text-ink-2">{d}</p></div>
            </div>
          ))}
        </div>
      </TvCard>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Status announcer — live region demo</h3>
          <p className="tvy-body-s text-ink-3">Screen readers hear this; sighted users see the equivalent toast.</p>
          <div aria-live="polite" className="tvy-mono-s min-h-6 rounded-[var(--tvy-radius-sm)] bg-[var(--tvy-color-surface-sunken)] p-2 text-ink-2">{announced || "—"}</div>
          <div className="flex gap-2">
            <TvButton variant="secondary" size="sm" onClick={() => { const m = "Agent run ASM-3301 completed — assessment ready."; setAnnounced(m); push({ title: "Agent completed", body: m, tone: "success" }); }}>Announce completion</TvButton>
            <TvButton variant="secondary" size="sm" onClick={() => { const m = "Approval required — ATLAS work-order proposal."; setAnnounced(m); push({ title: "Approval required", body: m, tone: "warning" }); }}>Announce approval</TvButton>
          </div>
        </TvCard>
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Focus navigation demo</h3>
          <p className="tvy-body-s text-ink-3">Tab through these controls — the focus ring and order are part of the contract.</p>
          <div className="flex flex-wrap gap-2">
            <TvButton variant="primary">First</TvButton>
            <TvButton variant="secondary">Second</TvButton>
            <TvSwitch checked={false} onCheckedChange={() => undefined} label="Third" />
            <TvInput placeholder="Fourth — text field" aria-label="Fourth" className="w-40" />
            <TvButton variant="ghost">Fifth</TvButton>
          </div>
          <p className="tvy-micro text-ink-3">Skip link: the first tab stop on every page is “Skip to main content” (visible on focus).</p>
        </TvCard>
      </section>
    </ViewFrame>
  );
}

function TavyraIconCheck() {
  return <TavyraIcon name="sec-shield-check" size={16} />;
}

/* =============================== ASSET REGISTRY =============================== */

export function AssetRegistryView() {
  return (
    <ViewFrame>
      <SectionHeading eyebrow="PROVENANCE GATE" title="Asset ownership & registry">
        Every production asset is authored, drawn or coded by the implementation team and traceable in this
        register. AI-generated imagery is rejected at review; licences are recorded per asset; editable source
        is canonical — never just exports.
      </SectionHeading>

      <TvCard elevation="low" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]" aria-label="Asset provenance register">
            <thead>
              <tr className="border-b border-line-subtle bg-[var(--tvy-color-surface-workspace)]">
                {["Asset", "Required source", "Status", "Author", "Authoring method", "Licence", "Ownership", "Editable source"].map((h) => (
                  <th key={h} scope="col" className="tvy-label whitespace-nowrap px-3 py-2.5 text-ink-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ASSET_MANIFEST.map((a) => (
                <tr key={a.asset} className="border-b border-line-subtle last:border-0 align-top">
                  <td className="px-3 py-2.5 font-medium text-ink">{a.asset}</td>
                  <td className="px-3 py-2.5 text-ink-2">{a.required}</td>
                  <td className="px-3 py-2.5"><TvBadge tone={a.status === "pass" ? "success" : "pending"} dot={a.status === "pass"}>{a.status}</TvBadge></td>
                  <td className="px-3 py-2.5 text-ink-2">{a.author}</td>
                  <td className="px-3 py-2.5 text-ink-2">{a.method}</td>
                  <td className="px-3 py-2.5 text-ink-2">{a.licence}</td>
                  <td className="px-3 py-2.5 text-ink-2">{a.ownership}</td>
                  <td className="px-3 py-2.5"><span className="tvy-mono-s text-ink-3">{a.source}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TvCard>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Provenance gate — engineering workflow</h3>
          <ul className="flex flex-col gap-2 text-[13px] text-ink-2">
            <li>1 · New assets enter only through the registry with author + method + licence recorded.</li>
            <li>2 · Review rejects: AI-generated imagery, unlicensed artwork, unexplained external URLs, generated placeholders, copied competitor branding, fake live-data visualizations.</li>
            <li>3 · CI runs the token build + contrast audit; token drift fails the build.</li>
            <li>4 · The 3D scene binds to application data — fabricated network activity is a defect.</li>
          </ul>
        </TvCard>
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Typeface licences</h3>
          <div className="flex flex-col gap-2 text-[13px]">
            {[["Sora", "SIL Open Font License 1.1"], ["Inter", "SIL Open Font License 1.1"], ["IBM Plex Mono", "SIL Open Font License 1.1"]].map(([f, l]) => (
              <div key={f} className="flex items-center justify-between rounded-[var(--tvy-radius-md)] border border-line-subtle px-3 py-2">
                <span className="font-medium text-ink">{f}</span>
                <TvBadge tone="success">{l}</TvBadge>
              </div>
            ))}
            <p className="tvy-body-s text-ink-3">Self-hosted through next/font — no runtime Google CDN dependency; files are pinned at build time.</p>
          </div>
        </TvCard>
      </div>
      <p className="tvy-micro text-ink-3">{DEMO_DATA_NOTE}</p>
    </ViewFrame>
  );
}
