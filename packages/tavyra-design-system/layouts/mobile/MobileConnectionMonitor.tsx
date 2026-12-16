"use client";
import { TvButton } from "../../components/primitives";
import { IntegrationStatus, type IntegrationState } from "../../components/domain";

/** Dedicated mobile connection monitor — compact connector health rows. */
export function MobileConnectionMonitor({
  connectors,
  onRetry,
}: {
  connectors: ReadonlyArray<{ id: string; name: string; state: IntegrationState; latency?: string; lastError?: string }>;
  onRetry?: (id: string) => void;
}) {
  return (
    <section aria-label="Connection monitor" className="flex flex-col gap-2 rounded-[var(--tvy-radius-lg)] border border-line-subtle bg-panel p-4">
      <h3 className="tvy-h4 text-ink">Connection monitor</h3>
      {connectors.length === 0 && <p className="tvy-body-s text-ink-3">No connectors registered.</p>}
      <ul className="flex flex-col gap-2">
        {connectors.map((c) => (
          <li key={c.id} className="flex flex-col gap-1.5 rounded-[var(--tvy-radius-md)] border border-line-subtle bg-[var(--tvy-color-surface-workspace)] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-ink">{c.name}</span>
              <IntegrationStatus state={c.state} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {c.latency && <span className="tvy-mono-s text-ink-3">p95 {c.latency}</span>}
              {onRetry && (
                <TvButton variant="secondary" size="sm" className="ml-auto" onClick={() => onRetry(c.id)}>
                  Retry
                </TvButton>
              )}
            </div>
            {c.lastError && (
              <p className="tvy-mono-s rounded-[var(--tvy-radius-sm)] border border-warn-line bg-warn-bg px-2 py-1 text-[11px] text-warn">
                {c.lastError}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
