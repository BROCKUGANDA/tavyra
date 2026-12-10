"use client";
/**
 * TAVYRA operations demonstration workspace.
 * Exercises the full design system in a realistic operational composition.
 * ALL data is clearly-labelled synthetic demonstration content.
 */
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  MetricCard, DataGrid, ChartPanel, Timeline, SearchPanel, type GridColumn,
} from "@/ds/data";
import {
  CaseCard, ActionApprovalPanel, ProofRelayTimeline, AgentIdentityCard, AgentExecutionTrace,
  AgentTaskPanel, ConnectorCard, WebhookInspector, ProofAnchorCard, FinalityIndicator, MerkleProofViewer,
  ChainIdentity, ResolutionCard,
} from "@/ds/domain";
import { TvButton, TvBadge, TvCard, EmptyState, TvSwitch } from "@/ds/primitives";
import { useToast } from "@/ds/overlays";
import { useHaptics } from "@/ds/haptics";
import { LivingRelay3D } from "@/ds/relay3d";
import { useTavyraPrefs } from "@/ds/theme";
import {
  DEMO_AGENTS, DEMO_CASES, DEMO_PROOF_STAGES, DEMO_TRACE, DEMO_CONNECTORS, DEMO_WEBHOOK,
  DEMO_PROOF_BATCHES, DEMO_MERKLE, DEMO_METRICS, DEMO_TIMELINE, DEMO_TREND, DEMO_CATEGORY_LOAD,
  DEMO_RELAY_NODES, DEMO_RELAY_LINKS, DEMO_DATA_LABEL, DEMO_DATA_NOTE,
} from "@/lib/demo-data";
import { LiveOperations } from "./live-operations";
import { ViewFrame } from "./foundation-views";

export function OperationsView() {
  const { push } = useToast();
  const { haptic } = useHaptics();
  const { motionEnabled } = useTavyraPrefs();
  const [query, setQuery] = useState("");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(DEMO_CASES[0].id);
  const [approvalsOpen, setApprovalsOpen] = useState(1);
  const [relaysLive, setRelaysLive] = useState(true);

  const cases = useMemo(
    () => DEMO_CASES.filter((c) => c.title.toLowerCase().includes(query.toLowerCase()) || c.ref.toLowerCase().includes(query.toLowerCase())),
    [query]
  );
  const selectedCase = DEMO_CASES.find((c) => c.id === selectedCaseId);

  const cols: GridColumn<(typeof DEMO_CASES)[number]>[] = [
    { key: "ref", header: "Reference", render: (r) => <span className="tvy-mono-s text-ink">{r.ref}</span>, sortValue: (r) => r.ref },
    { key: "title", header: "Case", render: (r) => <span className="text-ink-2">{r.title}</span> },
    { key: "status", header: "Status", render: (r) => <TvBadge tone={r.status === "Awaiting approval" ? "pending" : r.status.includes("Resolved") ? "success" : "info"}>{r.status.toLowerCase()}</TvBadge> },
    { key: "priority", header: "Priority", render: (r) => <TvBadge tone={r.priority === "critical" ? "danger" : r.priority === "elevated" ? "warning" : "neutral"} dot={r.priority !== "routine"}>{r.priority}</TvBadge> },
    { key: "org", header: "Assignment", render: (r) => <span className="text-ink-2">{r.assignedOrg ?? "—"}</span> },
  ];

  return (
    <ViewFrame>
      <header className="flex flex-col gap-1.5">
        <p className="tvy-micro text-ink-3">OPERATIONS · AGENT LIFECYCLE</p>
        <h1 className="tvy-h2 text-ink">Operations workspace</h1>
      </header>
      <LiveOperations />

      <header className="flex flex-col gap-1.5">
        <p className="tvy-micro text-ink-3">CONCEPT DEMONSTRATION</p>
        <h2 className="tvy-h3 text-ink">Synthetic operations showcase</h2>
        <p className="tvy-body-s max-w-[76ch] text-ink-2">
          The sections below exercise the broader product vision with synthetic data. Approvals, connectors,
          proof anchoring and analytics here are illustrative and do not change live cases.
        </p>
      </header>
      {/* Synthetic data banner — honesty contract */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--tvy-radius-md)] border border-warn-line bg-warn-bg px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <TvBadge tone="warning" dot>{DEMO_DATA_LABEL}</TvBadge>
          <p className="text-[12.5px] text-ink">{DEMO_DATA_NOTE}</p>
        </div>
        <label className="flex items-center gap-2 text-[12px] text-ink-2">
          <TvSwitch checked={relaysLive} onCheckedChange={setRelaysLive} label="Ambient relay motion" />
          ambient motion
        </label>
      </div>

      {/* Metrics */}
      <section aria-label="Operational overview" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {DEMO_METRICS.map((m) => <MetricCard key={m.label} metric={m} />)}
      </section>

      {/* Map + agents */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <TvCard elevation="low" className="flex flex-col gap-3 xl:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <h3 className="tvy-h4">Geographic activity — Living Relay</h3>
            <TvBadge tone="neutral">drag · zoom · select nodes</TvBadge>
          </div>
          <LivingRelay3D nodes={DEMO_RELAY_NODES} links={DEMO_RELAY_LINKS} motionOn={relaysLive && motionEnabled} quality="high" height={330} />
        </TvCard>
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Agent network</h3>
          <div className="tvy-scrollbox flex max-h-[330px] flex-col gap-2.5 pr-1">
            {DEMO_AGENTS.slice(0, 4).map((a) => (
              <AgentIdentityCard key={a.id} glyph={a.glyph} name={a.name} role={a.role} status={a.status} activeRuns={a.activeRuns} queue={a.queue} avgDuration={a.avgDuration} successRate={a.successRate} />
            ))}
          </div>
        </TvCard>
      </section>

      {/* Cases + detail */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="flex flex-col gap-3">
          <SearchPanel value={query} onChange={setQuery} placeholder="Search cases…" />
          <AnimatePresence mode="popLayout">
            {cases.map((c, i) => (
              <motion.div
                key={c.id}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: motionEnabled ? 0.18 : 0, delay: Math.min(i * 0.04, 0.2) }}
              >
                <CaseCard
                  c={c}
                  selected={c.id === selectedCaseId}
                  onOpen={() => { setSelectedCaseId(c.id); haptic("selection"); }}
                />
              </motion.div>
            ))}
          </AnimatePresence>
          {cases.length === 0 && (
            <EmptyState
              icon="note-inbox"
              title="No cases match these filters"
              body="Adjust the search to widen the view."
              action={<TvButton variant="secondary" size="sm" onClick={() => setQuery("")}>Clear search</TvButton>}
            />
          )}
        </div>

        {/* Case workspace — the Proof Relay is the centrepiece */}
        <TvCard elevation="medium" className="flex flex-col gap-5 xl:col-span-2" padding="p-6">
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="tvy-mono-s text-ink-3">{selectedCase?.ref}</p>
              <h3 className="tvy-h3">{selectedCase?.title}</h3>
              <p className="tvy-body-s mt-1 text-ink-3">{selectedCase?.category} · {selectedCase?.location}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <TvBadge tone={selectedCase?.priority === "critical" ? "danger" : "warning"} dot>{selectedCase?.priority}</TvBadge>
              <TvBadge tone="info">{selectedCase?.status}</TvBadge>
              {selectedCase?.reporterSafe && <TvBadge tone="accent" icon="sec-shield">privacy protected</TvBadge>}
            </div>
          </header>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="flex flex-col gap-5">
              <section className="flex flex-col gap-3">
                <h4 className="tvy-label text-ink-2">Case history</h4>
                <Timeline events={DEMO_TIMELINE} />
              </section>
              <section className="flex flex-col gap-3">
                <h4 className="tvy-label text-ink-2">Agent execution trace</h4>
                <AgentExecutionTrace steps={DEMO_TRACE} />
              </section>
            </div>
            <div className="flex flex-col gap-5">
              <ProofRelayTimeline stages={DEMO_PROOF_STAGES} />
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
                    summary:
                      "Creates an authorized work order in the connected maintenance system (demo connector). Execution is idempotent; the external reference links back to this case and STEWARD monitors completion.",
                    requestedAt: "12:15",
                  }}
                  onApprove={() => {
                    setApprovalsOpen(0);
                    haptic("criticalConfirmation");
                    push({
                      title: "Action approved",
                      body: "Synthetic decision recorded locally; no external action was executed. Use Live case operations above for the persisted lifecycle.",
                      tone: "success",
                    });
                  }}
                  onReject={() => { setApprovalsOpen(0); push({ title: "Action rejected", body: "ATLAS will prepare a revised proposal.", tone: "info" }); }}
                  onModify={() => push({ title: "Modification requested", body: "The proposal returned to ATLAS with operator notes.", tone: "info" })}
                />
              ) : (
                <EmptyState
                  icon="gov-approval"
                  title="Approval queue is clear"
                  body="New consequential proposals appear here with their full evidence and policy basis."
                  action={<TvButton variant="secondary" size="sm" onClick={() => setApprovalsOpen(1)}>Restore demo request</TvButton>}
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
            </div>
          </div>
        </TvCard>
      </section>

      {/* Charts */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartPanel title="Reports vs verified resolutions" description="Weekly trend (demo)" series={DEMO_TREND} xKey="week" yKeys={["reports", "resolutions"]} />
        <ChartPanel title="Case load by category" description="Distribution (demo)" series={DEMO_CATEGORY_LOAD} xKey="category" yKeys={["cases"]} kind="bar" />
      </section>

      {/* Integrations + chain */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Integration health</h3>
          <div className="flex flex-col gap-2.5">
            {DEMO_CONNECTORS.slice(0, 4).map((c) => <ConnectorCard key={c.name} {...c} />)}
          </div>
        </TvCard>
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Webhook inspector</h3>
          <WebhookInspector {...DEMO_WEBHOOK} />
          <h3 className="tvy-h4">Proof anchors</h3>
          <div className="flex flex-col gap-2.5">
            {DEMO_PROOF_BATCHES.map((b) => <ProofAnchorCard key={b.batch} batch={b.batch} chain={b.chain} txHash={b.txHash} state={b.state} confirmations={b.confirmations} finality={b.finality} />)}
          </div>
        </TvCard>
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Finality + Merkle</h3>
          <FinalityIndicator state="confirmed" confirmations={15} required={24} />
          <ChainIdentity chain="ethereum" address="0x7c41…9b2e · Sepolia testnet (demo)" protocol="Proof Relay v2" />
          <MerkleProofViewer root={DEMO_MERKLE.root} leaves={DEMO_MERKLE.leaves} path={DEMO_MERKLE.path} />
          <ResolutionCard caseRef="TAV-2026-0405" verifiedBy="VERA + operator" outcome="verified" verifiedAt="09:47" notes="Resolution photo matches the reported corridor; provenance chain intact." />
        </TvCard>
      </section>

      {/* Directory table */}
      <DataGrid ariaLabel="Case directory" caption="Synthetic case directory" columns={cols} rows={cases} density="compact" onRowClick={(r) => setSelectedCaseId(r.id)} selectedId={selectedCaseId} empty={{ title: "No cases match" }} />
    </ViewFrame>
  );
}
