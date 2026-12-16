"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DataGrid, Timeline, type GridColumn } from "@tavyra/components/data";
import { TvBadge, TvButton, TvCard, TvTextarea } from "@tavyra/components/primitives";
import { TvDialog, useToast } from "@tavyra/components/overlays";
import { useHaptics } from "@tavyra/haptics";
import { useSession } from "@/lib/rbac";
import { actOnCase, listOperationsCases, verifyCaseChain, type CaseAction, type ChainVerification, type OperationsCase } from "@/lib/operations-store";

const STAGE_TONE: Record<string, "neutral" | "info" | "pending" | "success" | "warning" | "danger"> = {
  "evidence-review": "info",
  proposed: "pending",
  approved: "success",
  executed: "success",
  resolved: "success",
};

export function LiveOperations() {
  const { can } = useSession();
  const { push } = useToast();
  const { haptic } = useHaptics();
  const [cases, setCases] = useState<OperationsCase[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<CaseAction | null>(null);
  const [note, setNote] = useState("");
  const [resolution, setResolution] = useState("");
  const [chain, setChain] = useState<ChainVerification | null>(null);
  const [confirmAction, setConfirmAction] = useState<"approve" | "execute" | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await listOperationsCases();
      setCases(rows);
      setSelectedId((current) => current ?? rows[0]?.id ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The operations registry is unavailable.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const selected = cases.find((caseRecord) => caseRecord.id === selectedId) ?? null;
  const metrics = useMemo(() => ({
    total: cases.length,
    review: cases.filter((caseRecord) => caseRecord.stage === "evidence-review").length,
    approval: cases.filter((caseRecord) => caseRecord.stage === "proposed").length,
    resolved: cases.filter((caseRecord) => caseRecord.stage === "resolved").length,
  }), [cases]);

  const columns: GridColumn<OperationsCase>[] = [
    { key: "ref", header: "Reference", render: (row) => <span className="tvy-mono-s text-ink">{row.ref}</span> },
    { key: "title", header: "Signal", render: (row) => <span className="block max-w-[280px] truncate" title={row.title}>{row.title}</span> },
    { key: "priority", header: "Priority", render: (row) => <TvBadge tone={row.priority === "critical" ? "danger" : row.priority === "elevated" ? "warning" : "neutral"}>{row.priority}</TvBadge> },
    { key: "stage", header: "Stage", render: (row) => <TvBadge tone={STAGE_TONE[row.stage] ?? "neutral"}>{row.stage.replaceAll("-", " ")}</TvBadge> },
    { key: "owner", header: "Contributor", render: (row) => <span className="block max-w-[160px] truncate text-ink-2">{row.owner.org || row.owner.name}</span> },
  ];

  const verify = async () => {
    if (!selected) return;
    try {
      setChain(await verifyCaseChain(selected.id));
    } catch (cause) {
      push({ title: "Chain verification failed", body: cause instanceof Error ? cause.message : "Try again shortly.", tone: "danger" });
    }
  };

  const act = async (action: CaseAction) => {
    if (!selected || pending) return;
    setPending(action);
    try {
      const updated = await actOnCase(selected.id, action, {
        ...(note.trim() ? { note: note.trim() } : {}),
        ...(action === "verify" ? { resolution: resolution.trim() } : {}),
      });
      setCases((current) => current.map((caseRecord) => caseRecord.id === updated.id ? { ...caseRecord, ...updated, owner: caseRecord.owner } : caseRecord));
      setNote("");
      setResolution("");
      haptic("criticalConfirmation");
      push({
        title: action === "execute" ? "Simulated action executed" : `Case ${action}d`,
        body: action === "execute" ? `${updated.receipt?.externalRef ?? "Receipt"} accepted by the simulation adapter; no external system was called.` : `${updated.ref} is now ${updated.status.toLowerCase()}.`,
        tone: "success",
      });
      setChain(null);
    } catch (cause) {
      push({ title: "Action not completed", body: cause instanceof Error ? cause.message : "Refresh the case and try again.", tone: "danger" });
    } finally {
      setPending(null);
    }
  };

  return (
    <section className="flex flex-col gap-4" aria-labelledby="tvy-live-operations">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="tvy-micro text-ink-3">PERSISTED AGENT LIFECYCLE</p>
          <h2 id="tvy-live-operations" className="tvy-h3 mt-1 text-ink">Live case operations</h2>
          <p className="tvy-body-s mt-1 max-w-[76ch] text-ink-2">
            Real submissions appear here. Operators can draft a proposal, approve or reject it, execute a clearly-labelled
            simulated work order and verify the resolution. Every transition appends a SHA-256-chained event.
          </p>
        </div>
        <TvButton variant="secondary" size="sm" icon="int-sync" onClick={() => void refresh()} loading={loading}>Refresh live cases</TvButton>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Live case metrics">
        {[
          ["Total submitted", metrics.total],
          ["Evidence review", metrics.review],
          ["Awaiting approval", metrics.approval],
          ["Resolved", metrics.resolved],
        ].map(([label, value]) => (
          <TvCard key={label} elevation="low" padding="p-4">
            <p className="tvy-micro text-ink-3">{label}</p>
            <p className="tvy-num mt-1 text-[24px] font-semibold text-ink">{value}</p>
          </TvCard>
        ))}
      </div>

      {error && <p role="alert" className="rounded-[var(--tvy-radius-md)] border border-crit-line bg-crit-bg px-4 py-3 text-[12.5px] text-ink">{error}</p>}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.4fr_1fr]">
        <TvCard elevation="low" className="min-w-0">
          <DataGrid
            ariaLabel="Live submitted cases"
            caption="Persisted cases submitted through TAVYRA intake"
            columns={columns}
            rows={cases}
            loading={loading}
            onRowClick={(row) => { setSelectedId(row.id); setChain(null); setNote(""); setResolution(""); }}
            selectedId={selected?.id}
            empty={{ title: "No live submissions yet", body: "Create a contributor account and submit a signal to exercise the full lifecycle." }}
          />
        </TvCard>

        {selected ? (
          <TvCard elevation="medium" padding="p-5" className="flex min-w-0 flex-col gap-4">
            <header>
              <p className="tvy-mono-s text-ink-3">{selected.ref} · risk {selected.riskScore}/100</p>
              <h3 className="tvy-h4 mt-1 break-words text-ink">{selected.title}</h3>
              <p className="tvy-body-s mt-1 text-ink-2">{selected.category} · {selected.location}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <TvBadge tone={STAGE_TONE[selected.stage] ?? "neutral"}>{selected.stage.replaceAll("-", " ")}</TvBadge>
                {selected.status.toLowerCase() !== selected.stage.replaceAll("-", " ") && <TvBadge tone="neutral">{selected.status}</TvBadge>}
              </div>
            </header>

            {selected.proposal && (
              <section className="rounded-[var(--tvy-radius-md)] border border-line-subtle bg-workspace p-3.5">
                <h4 className="tvy-label text-ink-2">AGENT PROPOSAL</h4>
                <p className="tvy-body-s mt-1.5 break-words leading-[1.6] text-ink-2">{selected.proposal}</p>
              </section>
            )}

            {selected.receipt && (
              <section className="rounded-[var(--tvy-radius-md)] border border-ok-line bg-ok-bg p-3.5">
                <h4 className="tvy-label text-ink">SIMULATION RECEIPT · {selected.receipt.externalRef}</h4>
                <p className="tvy-body-s mt-1.5 break-words leading-[1.6] text-ink-2">{selected.receipt.detail}</p>
              </section>
            )}

            {selected.resolution && (
              <section className="rounded-[var(--tvy-radius-md)] border border-ok-line bg-ok-bg p-3.5">
                <h4 className="tvy-label text-ink">VERIFIED RESOLUTION</h4>
                <p className="tvy-body-s mt-1.5 break-words leading-[1.6] text-ink-2">{selected.resolution}</p>
              </section>
            )}

            {can("ops.approve") && !["resolved", "executed"].includes(selected.stage) && (
              <div className="flex flex-col gap-2.5">
                <label htmlFor="tvy-operator-note" className="tvy-label text-ink-2">Operator note (optional)</label>
                <TvTextarea id="tvy-operator-note" name="operatorNote" rows={2} value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} placeholder="Context for the proposal or decision…" />
              </div>
            )}

            {selected.stage === "evidence-review" && can("ops.view") && (
              <TvButton variant="primary" icon="agent-core" loading={pending === "propose"} disabled={pending !== null} onClick={() => void act("propose")}>Draft response proposal</TvButton>
            )}
            {selected.stage === "proposed" && can("ops.approve") && (
              <div className="flex flex-wrap gap-2">
                <TvButton variant="primary" icon="gov-approval" disabled={pending !== null} onClick={() => setConfirmAction("approve")}>Approve proposal</TvButton>
                <TvButton variant="danger" icon="sys-dot-crit" loading={pending === "reject"} disabled={pending !== null} onClick={() => void act("reject")}>Return for revision</TvButton>
              </div>
            )}
            {selected.stage === "approved" && can("ops.approve") && (
              <TvButton variant="primary" icon="ops-handoff" disabled={pending !== null} onClick={() => setConfirmAction("execute")}>Execute simulated work order</TvButton>
            )}
            {selected.stage === "executed" && can("ops.approve") && (
              <div className="flex flex-col gap-2.5">
                <label htmlFor="tvy-resolution" className="tvy-label text-ink-2">Resolution evidence</label>
                <TvTextarea id="tvy-resolution" name="resolution" rows={3} value={resolution} onChange={(event) => setResolution(event.target.value)} maxLength={1000} placeholder="Describe the verified outcome and evidence…" />
                <TvButton variant="primary" icon="chain-confirm" loading={pending === "verify"} disabled={pending !== null || resolution.trim().length < 10} onClick={() => void act("verify")}>Verify resolution</TvButton>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 border-t border-line-subtle pt-3">
              <TvButton variant="ghost" size="sm" icon="evidence-fingerprint" onClick={() => void verify()}>Verify event chain</TvButton>
              {chain && <TvBadge tone={chain.valid ? "success" : "danger"} icon={chain.valid ? "sys-dot-ok" : "sys-dot-crit"}>{chain.valid ? `${chain.eventCount} events verified` : `broken at event ${chain.brokenSequence}`}</TvBadge>}
            </div>

            <Timeline events={selected.events.map((event) => ({
              id: event.id,
              title: `${event.actor} — ${event.action}`,
              meta: new Intl.DateTimeFormat([], { dateStyle: "medium", timeStyle: "short" }).format(new Date(event.createdAt)),
              body: [event.tool ? `Tool: ${event.tool}` : null, event.detail].filter(Boolean).join(" · ") || undefined,
              monoRef: event.hash ? `SHA-256 ${event.hash}` : undefined,
              tone: selected.stage === "resolved" ? "success" : "info",
            }))} />
          </TvCard>
        ) : !loading && (
          <TvCard elevation="low"><p className="tvy-body-s text-ink-2">Select a live case to inspect its proposal, receipt and hash-chained event trail.</p></TvCard>
        )}
      </div>
      <TvDialog
        open={confirmAction !== null}
        onOpenChange={(open) => { if (!open) setConfirmAction(null); }}
        title={confirmAction === "execute" ? "Confirm simulated execution" : "Confirm approval"}
        description={confirmAction === "execute" ? "This records a durable simulation receipt. No external work order is created." : "This records your identity and authorizes the next governed stage."}
        footer={<>
          <TvButton variant="ghost" onClick={() => setConfirmAction(null)}>Cancel</TvButton>
          <TvButton variant="primary" loading={pending !== null} disabled={pending !== null} onClick={() => { const action = confirmAction; setConfirmAction(null); if (action) void act(action); }}>Confirm action</TvButton>
        </>}
      >
        <p className="tvy-body-s text-ink-2">{selected?.ref} · {selected?.title}</p>
      </TvDialog>
    </section>
  );
}
