"use client";
/**
 * TAVYRA — Public transparency ledger.
 *
 * A product surface, not a courtesy: verified resolutions, explicit finality
 * and honest service states, published for everyone. Operational internals —
 * agent queues, connector credentials, case workflows — stay private by
 * contract, and this page says so in plain language.
 */
import { ResolutionCard, FinalityIndicator, ProofAnchorCard } from "@tavyra/components/domain";
import { TvBadge, TvButton, TvCard, EmptyState } from "@tavyra/components/primitives";
import { TavyraIcon } from "@tavyra/icons";
import { RelayGlyph } from "@tavyra/glyphs";
import { useHaptics } from "@tavyra/haptics";
import { useTavyraPrefs } from "@tavyra/theme";
import { DEMO_CASES, DEMO_CONNECTORS, DEMO_PROOF_BATCHES, DEMO_DATA_LABEL } from "@/lib/demo-data";

export function TransparencyView({ onNavigate }: { onNavigate: (id: string) => void }) {
  const { haptic } = useHaptics();
  const { motionEnabled } = useTavyraPrefs();
  const resolutions = DEMO_CASES.filter((c) => c.status.toLowerCase().includes("resolved"));

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="tvy-micro text-ink-3">PUBLIC LEDGER · OPEN ACCESS</p>
          <h1 className="tvy-h2 text-ink">Public transparency</h1>
          <p className="tvy-body-s mt-1 max-w-[72ch] text-ink-2">
            Resolutions are published only once their evidence chain is anchored and verified. What you read
            here is the same record institutional roles see — minus the internals that must stay private.
          </p>
        </div>
        <TvBadge tone="warning" dot>{DEMO_DATA_LABEL}</TvBadge>
      </header>

      <TvCard elevation="medium" padding="p-6" className="tvy-mat-atmos flex flex-col gap-3">
        <div className="flex items-center gap-2.5">
          <TavyraIcon name="sec-shield-check" size={18} className="text-success" />
          <h2 className="tvy-h4">What this ledger guarantees</h2>
        </div>
        <p className="tvy-body-s max-w-[80ch] leading-[1.6] text-ink-2">
          Public transparency is a product surface, not a courtesy. Nothing here is editable; corrections
          enter the relay as new evidence, never as silent rewrites. Operational internals — agent queues,
          connector credentials, case workflows — remain private to authorized roles.
        </p>
        <div className="flex flex-wrap gap-2">
          <TvBadge tone="success" icon="chain-confirm">verified resolutions only</TvBadge>
          <TvBadge tone="info" icon="evidence-chain">finality states are explicit</TvBadge>
          <TvBadge tone="neutral" icon="sec-lock">operational internals excluded</TvBadge>
        </div>
      </TvCard>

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
              <TvBadge tone={c.state === "connected" ? "success" : c.state === "testing" ? "info" : "warning"} dot>{c.state.replace("_", " ")}</TvBadge>
            </li>
          ))}
        </ul>
      </TvCard>

      <div className="flex flex-wrap items-center gap-2.5">
        <TvButton
          variant="secondary"
          icon="sec-shield"
          onClick={() => { haptic("selection"); onNavigate("signup"); }}
        >
          Create a free account to follow cases
        </TvButton>
        <TvButton
          variant="ghost"
          icon="a11y-focus"
          onClick={() => { haptic("selection"); onNavigate("accessibility"); }}
          className={motionEnabled ? "" : ""}
        >
          Read the accessibility statement
        </TvButton>
        <span className="flex items-center gap-2 text-ink-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-full border border-line text-accent-text">
            <RelayGlyph glyph="relay-core" size={14} />
          </span>
          <span className="tvy-micro">anchored · auditable · public</span>
        </span>
      </div>
    </div>
  );
}
