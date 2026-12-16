"use client";
/**
 * TAVYRA — Agent fleet directory.
 *
 * The seven accountable agents, each with scoped tool permissions, live
 workload and a replayable execution trace. Autonomy here is always
 * permission-scoped: consequential tools stay behind the human gate.
 */
import { useState } from "react";
import { AgentIdentityCard, AgentPermissionPanel, AgentTaskPanel, AgentExecutionTrace } from "@tavyra/components/domain";
import { TvBadge, TvButton, TvCard, EmptyState } from "@tavyra/components/primitives";
import { RelayGlyph } from "@tavyra/glyphs";
import { TavyraIcon } from "@tavyra/icons";
import { useHaptics } from "@tavyra/haptics";
import { useToast } from "@tavyra/components/overlays";
import { DEMO_AGENTS, DEMO_TRACE, DEMO_DATA_LABEL } from "@/lib/demo-data";
import { ViewFrame } from "@tavyra/layouts/ViewFrame";

const TRACE_STAGE = ["Verify evidence", "Resolve jurisdiction", "Draft proposal", "Policy check", "Human approval"];

export function FleetView() {
  const { haptic } = useHaptics();
  const { push } = useToast();
  const [selectedId, setSelectedId] = useState<string>(DEMO_AGENTS[0].id);

  const selected = DEMO_AGENTS.find((a) => a.id === selectedId);

  return (
    <ViewFrame>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--tvy-radius-md)] border border-warn-line bg-warn-bg px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <TvBadge tone="warning" dot>{DEMO_DATA_LABEL}</TvBadge>
          <p className="text-[12.5px] text-ink">Fleet telemetry is synthetic demonstration content — traces replay recorded steps, never live activity.</p>
        </div>
        <TvBadge tone="neutral" icon="agent-core">{DEMO_AGENTS.length} accountable agents</TvBadge>
      </div>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Fleet roster */}
        <div className="flex flex-col gap-2.5">
          {DEMO_AGENTS.map((a) => (
            <button
              key={a.id}
              onClick={() => { setSelectedId(a.id); haptic("selection"); }}
              className="tvy-focus-ring rounded-[var(--tvy-radius-md)] text-left"
              aria-pressed={selectedId === a.id}
            >
              <div className={selectedId === a.id ? "ring-2 ring-[color-mix(in_srgb,var(--tvy-color-brand-accent)_45%,transparent)] rounded-[var(--tvy-radius-md)]" : ""}>
                <AgentIdentityCard
                  glyph={a.glyph} name={a.name} role={a.role} status={a.status}
                  activeRuns={a.activeRuns} queue={a.queue} avgDuration={a.avgDuration} successRate={a.successRate}
                />
              </div>
            </button>
          ))}
        </div>

        {/* Selected agent dossier */}
        {selected ? (
          <TvCard elevation="medium" padding="p-6" className="flex flex-col gap-5 xl:col-span-2">
            <header className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-4">
                <span className="flex h-14 w-14 items-center justify-center rounded-full border border-line bg-panel text-accent-text">
                  <RelayGlyph glyph={selected.glyph} size={30} />
                </span>
                <div>
                  <h2 className="tvy-h3 text-ink">{selected.name}</h2>
                  <p className="tvy-body-s mt-0.5 max-w-[56ch] text-ink-2">{selected.role}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <TvBadge tone={selected.status === "active" ? "success" : selected.status === "degraded" ? "warning" : selected.status === "idle" ? "neutral" : "danger"} dot>{selected.status}</TvBadge>
                    <TvBadge tone="neutral" icon="agent-processing">p50 {selected.avgDuration}</TvBadge>
                    <TvBadge tone="neutral" icon="ana-trend">{Math.round(selected.successRate * 100)}% success</TvBadge>
                  </div>
                </div>
              </div>
              <TvBadge tone={selected.activeRuns > 0 ? "pending" : "neutral"} dot={selected.activeRuns > 0}>
                {selected.activeRuns > 0 ? `${selected.activeRuns} active runs` : "no active runs"}
              </TvBadge>
            </header>

            <section className="flex flex-col gap-3">
              <h3 className="tvy-label text-ink-2">SCOPED TOOL PERMISSIONS</h3>
              <AgentPermissionPanel permissions={selected.permissions} />
              <p className="tvy-body-s text-ink-3">
                Tools are granted per scope and level. “Consequential” tools open the human gate — the agent
                prepares, a person decides, and both steps are recorded.
              </p>
            </section>

            <section className="flex flex-col gap-3">
              <h3 className="tvy-label text-ink-2">CURRENT EXECUTION TRACE</h3>
              <AgentExecutionTrace steps={DEMO_TRACE} />
            </section>

            <section className="flex flex-col gap-3">
              <h3 className="tvy-label text-ink-2">TASK PIPELINE</h3>
              <AgentTaskPanel
                glyph={selected.glyph}
                agent={selected.name}
                task="Prepare work-order proposal"
                stages={TRACE_STAGE}
                currentStage={4}
                approvalNeeded={selected.permissions.some((p) => p.level === "consequential")}
              />
            </section>

            <div className="flex flex-wrap items-center gap-2.5 border-t border-line-subtle pt-4">
              <TvButton variant="secondary" size="sm" icon="gov-audit" disabled>
                Trace replay · concept only
              </TvButton>
              <TvButton variant="ghost" size="sm" icon="gov-hierarchy" disabled>
                Escalation · concept only
              </TvButton>
            </div>
          </TvCard>
        ) : (
          <EmptyState icon="agent-core" title="Select an agent" body="Choose an agent from the roster to open its permission scope and trace." />
        )}
      </section>

      {/* Governance note */}
      <TvCard elevation="low" padding="p-5" className="tvy-mat-atmos flex flex-col gap-3">
        <div className="flex items-center gap-2.5">
          <TavyraIcon name="gov-hierarchy" size={18} className="text-accent-text" />
          <h3 className="tvy-h4">Why the fleet is accountable by construction</h3>
        </div>
        <p className="tvy-body-s max-w-[90ch] leading-[1.6] text-ink-2">
          Agents never hold ambient authority. Each run carries its scope, its tool grants and its policy
          context; the trace is written before results are consumed. When a step would change systems outside
          the relay, execution stops at the human gate and the proposal — with its evidence bundle — waits.
        </p>
      </TvCard>
    </ViewFrame>
  );
}
