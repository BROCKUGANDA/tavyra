"use client";
/**
 * TAVYRA — Case directory.
 *
 * The single searchable registry every role-safe surface reads from: triage,
 * status and evidence depth per case, with the full proof pipeline attached
 * to the selected record. Two record classes share this directory:
 *  - "yours" — cases filed through the intake console by the signed-in
 *    member, read live from the platform's backing store with their real
 *    append-only event trails.
 *  - registry records — the clearly-labelled synthetic demonstration set that
 *    exercises triage, review and resolution states end to end.
 * Consequential actions live in the operations workspace behind ops.approve.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DataGrid, SearchPanel, Timeline, type GridColumn,
} from "@tavyra/components/data";
import {
  ChainOfCustodyPanel, EvidenceCard, ProofRelayTimeline, ResolutionCard, VerificationReceipt,
} from "@tavyra/components/domain";
import { TvBadge, TvButton, TvCard, EmptyState, TvSegmented, cx } from "@tavyra/components/primitives";
import { TavyraIcon } from "@tavyra/icons";
import { RelayGlyph } from "@tavyra/glyphs";
import { useHaptics } from "@tavyra/haptics";
import { useSession } from "@/lib/rbac";
import { verifyCaseChain } from "@/lib/operations-store";
import { listMemberCases, type RegistryCase, type RegistryCaseEvent } from "@/lib/cases-store";
import {
  DEMO_CASES, DEMO_CUSTODY, DEMO_EVIDENCE, DEMO_PROOF_STAGES, DEMO_TIMELINE, DEMO_TRACE, DEMO_DATA_LABEL,
} from "@/lib/demo-data";
import { AgentExecutionTrace } from "@tavyra/components/domain";
import { MobileCaseWorkspace } from "@tavyra/layouts/mobile/MobileCaseWorkspace";
import { useMediaQuery } from "@tavyra/layouts/useMediaQuery";

type CaseFilter = "all" | "mine" | "active" | "resolved";

const FILTERS: Array<{ value: CaseFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "mine", label: "My cases" },
  { value: "active", label: "Active" },
  { value: "resolved", label: "Resolved" },
];

/** One searchable row — either a persisted member case or a demo registry record. */
interface DirectoryRow {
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
  confidence: number;
  mine: boolean;
  /** Real event trail — present only for persisted member cases. */
  events?: RegistryCaseEvent[];
  filedAt?: string;
  channel?: string;
  description?: string | null;
  checksum?: string | null;
  riskScore?: number;
  duplicateOfRef?: string | null;
  proposal?: string | null;
  receipt?: RegistryCase["receipt"];
  resolution?: string | null;
}

function memberToRow(c: RegistryCase): DirectoryRow {
  return {
    id: c.id,
    ref: c.ref,
    title: c.title,
    category: c.category,
    priority: (c.priority === "critical" || c.priority === "elevated" ? c.priority : "routine") as DirectoryRow["priority"],
    status: c.status,
    location: c.location,
    reporterSafe: c.privacyProtected,
    updatedAt: new Date(c.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    evidenceCount: 0,
    confidence: 0,
    mine: true,
    events: c.events,
    filedAt: new Date(c.createdAt).toISOString(),
    channel: c.channel,
    description: c.description ?? null,
    checksum: c.checksum,
    riskScore: c.riskScore,
    duplicateOfRef: c.duplicateOfRef,
    proposal: c.proposal,
    receipt: c.receipt,
    resolution: c.resolution,
  };
}

export function CasesView() {
  const { haptic } = useHaptics();
  const { user } = useSession();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<CaseFilter>("all");
  const [myCases, setMyCases] = useState<RegistryCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(DEMO_CASES[0]?.id ?? null);
  const [reloadToken, setReloadToken] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const isMobile = useMediaQuery("(max-width: 1279px)");
  const [chainState, setChainState] = useState<{ valid: boolean; eventCount: number; brokenSequence?: number | null } | null>(null);
  const [registryError, setRegistryError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    if (!user) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    listMemberCases(controller.signal)
      .then((rows) => {
        if (controller.signal.aborted) return;
        setMyCases(rows);
        setRegistryError(null);
      })
      .catch((e: unknown) => {
        if (controller.signal.aborted || (e as Error).name === "AbortError") return;
        setRegistryError(e instanceof Error ? e.message : "The case registry is unavailable — demo records only.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
  }, [user]);

  useEffect(() => {
    void refresh();
    return () => abortRef.current?.abort();
  }, [refresh, reloadToken]);

  const rows = useMemo<DirectoryRow[]>(() => {
    const mine = user ? myCases.map(memberToRow) : [];
    const demo = DEMO_CASES.map((c) => ({ ...c, mine: false }) as DirectoryRow);
    return [...mine, ...demo];
  }, [myCases, user]);

  const cases = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((c) => {
      const matches = !q || c.title.toLowerCase().includes(q) || c.ref.toLowerCase().includes(q) || c.category.toLowerCase().includes(q);
      const resolved = c.status.toLowerCase().includes("resolved");
      const passes =
        filter === "all" ||
        (filter === "mine" && c.mine) ||
        (filter === "resolved" ? resolved : filter === "active" ? !resolved : false);
      return matches && passes;
    });
  }, [rows, query, filter]);

  const selected = cases.find((c) => c.id === selectedId) ?? cases[0];

  const cols: GridColumn<DirectoryRow>[] = [
    { key: "ref", header: "Reference", render: (r) => <span className="tvy-mono-s text-ink">{r.ref}</span>, sortValue: (r) => r.ref },
    { key: "title", header: "Case", render: (r) => <span className="block max-w-[320px] truncate text-ink-2" title={r.title}>{r.title}</span> },
    { key: "mine", header: "Source", render: (r) => r.mine ? <TvBadge tone="accent" icon="sec-shield">yours</TvBadge> : <TvBadge tone="neutral">registry</TvBadge> },
    { key: "status", header: "Status", render: (r) => <TvBadge tone={r.status === "Awaiting approval" ? "pending" : r.status.includes("Resolved") ? "success" : "info"}>{r.status.toLowerCase()}</TvBadge> },
    { key: "priority", header: "Priority", render: (r) => <TvBadge tone={r.priority === "critical" ? "danger" : r.priority === "elevated" ? "warning" : "neutral"} dot={r.priority !== "routine"}>{r.priority}</TvBadge>, sortValue: (r) => r.priority },
    { key: "evidenceCount", header: "Evidence", render: (r) => <span className="tvy-num text-ink-2">{r.mine ? "review pending" : r.evidenceCount}</span>, sortValue: (r) => r.evidenceCount },
    { key: "confidence", header: "Confidence", render: (r) => <span className="tvy-num text-ink">{r.mine ? "—" : `${Math.round(r.confidence * 100)}%`}</span>, sortValue: (r) => r.confidence },
  ];

  const selectedCard =
    selected && !(loading && filter === "mine") ? (
<TvCard elevation="medium" padding="p-6" className="flex flex-col gap-5">
            <header>
              <p className="tvy-mono-s text-ink-3">{selected.ref}</p>
              <h2 className="tvy-h3 mt-1 text-ink">{selected.title}</h2>
              <p className="tvy-body-s mt-1 text-ink-3">{selected.category} · {selected.location}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {selected.mine && <TvBadge tone="accent" icon="sec-shield">your case</TvBadge>}
                <TvBadge tone={selected.priority === "critical" ? "danger" : selected.priority === "elevated" ? "warning" : "neutral"} dot>{selected.priority}</TvBadge>
                <TvBadge tone="info">{selected.status.toLowerCase()}</TvBadge>
                {selected.reporterSafe && <TvBadge tone="accent" icon="sec-shield">privacy protected</TvBadge>}
                {selected.mine && typeof selected.riskScore === "number" && <TvBadge tone="neutral">risk {selected.riskScore}/100</TvBadge>}
                {selected.duplicateOfRef && <TvBadge tone="warning">possible duplicate · {selected.duplicateOfRef}</TvBadge>}
              </div>
            </header>

            {selected.mine ? (
              /* Persisted record — real event trail from the backing store */
              <>
                {selected.description && (
                  <section className="flex flex-col gap-2">
                    <h3 className="tvy-label text-ink-2">REPORTED SIGNAL</h3>
                    <p className="tvy-body-s break-words leading-[1.6] text-ink-2">{selected.description}</p>
                    <div className="flex flex-wrap gap-2">
                      {selected.channel && <TvBadge tone="neutral" icon="comm-message">via {selected.channel}</TvBadge>}
                      {selected.filedAt && <TvBadge tone="neutral" icon="note-inbox">filed {new Date(selected.filedAt).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</TvBadge>}
                    </div>
                  </section>
                )}
                <section className="flex flex-col gap-2.5">
                  <h3 className="tvy-label text-ink-2">RELAY PIPELINE — PERSISTED AGENT RECORD</h3>
                  {selected.checksum && <p className="tvy-mono-s break-all text-[10px] text-ink-3">SHA-256 {selected.checksum}</p>}
                  {selected.events?.length ? (
                    <Timeline
                      events={selected.events.map((e) => ({
                        id: e.id,
                        title: `${e.actor} — ${e.action}`,
                        meta: new Date(e.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                        tone: "info" as const,
                        body: e.detail ?? undefined,
                      }))}
                    />
                  ) : (
                    <EmptyState icon="int-sync" title="Pipeline starting" body="The relay is recording this case's event trail — refresh to see new events." />
                  )}
                </section>
                <section className="flex flex-col gap-2.5 rounded-[var(--tvy-radius-md)] border border-line-subtle bg-[var(--tvy-color-surface-workspace)] p-4">
                  <div className="flex items-center gap-2.5">
                    <TavyraIcon name="evidence-scan" size={16} className="text-accent-text" />
                    <h3 className="tvy-h4">Human evidence review</h3>
                  </div>
                  <p className="tvy-body-s leading-[1.6] text-ink-2">
                    An authorized operator reviews the submission, drafts a response proposal and records any approval.
                    Execution uses a clearly-labelled simulation adapter until a real connector is authorized.
                  </p>
                  {selected.proposal && <p className="tvy-body-s break-words leading-[1.6] text-ink"><strong>Proposal:</strong> {selected.proposal}</p>}
                  {selected.receipt && <p className="tvy-body-s break-words leading-[1.6] text-ink"><strong>Simulation receipt:</strong> {selected.receipt.externalRef} · {selected.receipt.detail}</p>}
                  {selected.resolution && <p className="tvy-body-s break-words leading-[1.6] text-ink"><strong>Verified resolution:</strong> {selected.resolution}</p>}
                  <TvButton variant="ghost" size="sm" icon="evidence-fingerprint" onClick={() => { if (selected.mine) void verifyCaseChain(selected.id).then(setChainState).catch(() => setChainState({ valid: false, eventCount: 0 })); }}>Verify event chain</TvButton>
                  {chainState && <TvBadge tone={chainState.valid ? "success" : "danger"}>{chainState.valid ? `${chainState.eventCount} chained events verified` : `chain broken${chainState.brokenSequence ? ` at event ${chainState.brokenSequence}` : ""}`}</TvBadge>}
                </section>
              </>
            ) : (
              /* Demo record — labelled synthetic pipeline detail */
              <>
                <section className="flex flex-col gap-2.5">
                  <h3 className="tvy-label text-ink-2">CASE HISTORY</h3>
                  <Timeline events={DEMO_TIMELINE} />
                </section>
                <section className="flex flex-col gap-2.5">
                  <h3 className="tvy-label text-ink-2">AGENT EXECUTION</h3>
                  <AgentExecutionTrace steps={DEMO_TRACE} />
                </section>
              </>
            )}
          </TvCard>
    ) : (
      <EmptyState icon="note-inbox" title="Select a case" body="Choose a case from the directory to open its full record." />
    );

  const mineCount = rows.filter((r) => r.mine).length;

  return (
    <div className="flex flex-col gap-8">
      {/* Header + honesty label */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="tvy-micro text-ink-3">CASE REGISTRY</p>
          <h1 className="tvy-h2 text-ink">Case directory</h1>
          <p className="tvy-body-s mt-1 max-w-[72ch] text-ink-2">
            Every signal that passes intake becomes a case with a permanent reference. Your own submissions persist in the
            platform store under your account; the wider directory demonstrates the full relay life cycle.
          </p>
        </div>
        <TvBadge tone="warning" dot>{DEMO_DATA_LABEL}</TvBadge>
      </header>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[260px] flex-1 max-w-[420px]">
          <SearchPanel value={query} onChange={setQuery} placeholder="Search by reference, title or category…" />
        </div>
        <TvSegmented label="Filter cases" options={FILTERS} value={filter} onChange={(v) => { setFilter(v); haptic("selection"); }} />
        <TvBadge tone="neutral" icon="ops-clipboard">{cases.length} of {rows.length} cases{mineCount > 0 ? ` · ${mineCount} yours` : ""}</TvBadge>
        {loading && <TvBadge tone="info" dot>syncing your registry…</TvBadge>}
      </div>

      {registryError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--tvy-radius-md)] border border-warn-line bg-warn-bg px-4 py-2.5">
          <p className="text-[12.5px] text-ink">{registryError}</p>
          <TvButton variant="secondary" size="sm" icon="int-sync" onClick={() => { setLoading(true); setReloadToken((value) => value + 1); }}>Retry registry sync</TvButton>
        </div>
      )}

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Directory grid */}
        <TvCard elevation="low" className="flex flex-col gap-3 xl:col-span-2">
          <DataGrid
            ariaLabel="Case directory"
            caption="Case directory — select a row to open the case record"
            columns={cols}
            rows={cases}
            loading={loading && filter === "mine"}
            onRowClick={(r) => { setSelectedId(r.id); setChainState(null); haptic("selection"); if (isMobile) setMobileOpen(true); }}
            selectedId={selected?.id}
            empty={{ title: "No cases match", body: filter === "mine" ? "You have not filed any cases yet — submit a signal through the intake console." : "Adjust the search or filter to widen the view." }}
          />
        </TvCard>

        {/* Selected case record — desktop aside + dedicated mobile workspace */}
        <div className="hidden flex-col gap-4 xl:flex">{selectedCard}</div>
        {selected && !(loading && filter === "mine") && (
          <MobileCaseWorkspace open={mobileOpen} onOpenChange={setMobileOpen} title={selected.ref}>
            {selectedCard}
          </MobileCaseWorkspace>
        )}
      <p className="sr-only" aria-live="polite">{selected ? `Selected case ${selected.ref}: ${selected.title}` : "No case selected"}</p>
      </section>

      {/* Evidence + custody + proof — demo registry records only */}
      {selected && !selected.mine && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <TvCard elevation="low" className="flex flex-col gap-3">
            <h3 className="tvy-h4">Evidence on file</h3>
            <div className="flex flex-col gap-2.5">
              {DEMO_EVIDENCE.map((e) => <EvidenceCard key={e.id} {...e} />)}
            </div>
          </TvCard>
          <TvCard elevation="low" className="flex flex-col gap-3">
            <h3 className="tvy-h4">Chain of custody</h3>
            <ChainOfCustodyPanel steps={DEMO_CUSTODY} />
          </TvCard>
          <div className="flex flex-col gap-4">
            <TvCard elevation="low" className="flex flex-col gap-3">
              <h3 className="tvy-h4">Proof relay pipeline</h3>
              <ProofRelayTimeline stages={DEMO_PROOF_STAGES} />
            </TvCard>
            <TvCard elevation="low" className="flex flex-col gap-3">
              <h3 className="tvy-h4">Verification receipts</h3>
              <VerificationReceipt id="ASM-3301" verifiedAt="12:07" verifier="VERA" method="provenance cross-check" result="passed" />
              <VerificationReceipt id="ASM-3297" verifiedAt="11:42" verifier="VERA" method="duplicate resistance" result="passed" />
            </TvCard>
          </div>
        </section>
      )}

      {/* Published outcome */}
      {selected && !selected.mine && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <TvCard elevation="low" className="flex flex-col gap-3">
            <h3 className="tvy-h4">Published resolution</h3>
            <ResolutionCard
              caseRef={selected.ref}
              verifiedBy={selected.status.toLowerCase().includes("resolved") ? "VERA + operator" : "pending verification"}
              outcome={selected.status.toLowerCase().includes("resolved") ? "verified" : "pending"}
              verifiedAt={selected.updatedAt}
              notes={`Category: ${selected.category.toLowerCase()} · location withheld for privacy · confidence ${Math.round(selected.confidence * 100)}%.`}
            />
          </TvCard>
          <TvCard elevation="low" className={cx("flex flex-col gap-3", "tvy-mat-atmos")}>
            <div className="flex items-center gap-2.5">
              <TavyraIcon name="gov-audit" size={18} className="text-accent-text" />
              <h3 className="tvy-h4">Why this record is trustworthy</h3>
            </div>
            <p className="tvy-body-s leading-[1.6] text-ink-2">
              The case reference is permanent — corrections arrive as new evidence, never as rewrites. Agents act
              only inside scoped tool permissions; consequential moves require a human approval that is itself
              recorded. What you read here is the same chain the public transparency ledger publishes.
            </p>
            <div className="flex items-center gap-2.5 border-t border-line-subtle pt-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-line text-accent-text">
                <RelayGlyph glyph="proof-knot" size={15} />
              </span>
              <p className="tvy-micro text-ink-3">Proof Relay v2 · finality states explicit at every anchor</p>
            </div>
          </TvCard>
        </section>
      )}
    </div>
  );
}
