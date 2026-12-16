"use client";
/**
 * TAVYRA landing — Living Relay client island.
 * Dynamically imported (ssr:false) so Three.js never enters the landing
 * bundle or the server render. Renders the proprietary 3D scene over the
 * real (synthetic-labelled) demo dataset with the sanctioned static
 * fallback and the accessible dataset table — the scene is never required
 * for essential operations.
 */
import { useState } from "react";
import { TvBadge, TvButton } from "@tavyra/components/primitives";
import { useTavyraPrefs } from "@tavyra/theme";
import { LivingRelay3D, RelayStaticFallback, useRelayQuality } from "@tavyra/3d/relay3d";
import type { RelayNode } from "@tavyra/3d/contracts";
import { DEMO_RELAY_NODES, DEMO_RELAY_LINKS, DEMO_DATA_LABEL, DEMO_DATA_NOTE } from "@/lib/demo-data";

export function LandingRelay({ onOpenEngine }: { onOpenEngine: () => void }) {
  const { motionEnabled } = useTavyraPrefs();
  const { quality, reason } = useRelayQuality();
  const [selected, setSelected] = useState<RelayNode | null>(null);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <TvBadge tone="warning">{DEMO_DATA_LABEL}</TvBadge>
          <TvBadge tone="neutral">render tier: {quality} — {reason}</TvBadge>
        </div>
        <TvButton variant="secondary" size="sm" icon="geo-globe" onClick={onOpenEngine}>
          Open the 3D engine
        </TvButton>
      </div>

      <div className="relative">
        <LivingRelay3D
          nodes={DEMO_RELAY_NODES}
          links={DEMO_RELAY_LINKS}
          motionOn={motionEnabled}
          quality={quality}
          onSelect={setSelected}
          selectedId={selected?.id}
          height={480}
        />
        {selected && (
          <div
            role="status"
            className="tvy-shadow-floating absolute bottom-3 left-3 right-3 flex items-center justify-between gap-3 rounded-[var(--tvy-radius-md)] border border-line bg-elevated px-4 py-3 sm:right-auto sm:w-[380px]"
          >
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-ink">{selected.label}</p>
              <p className="tvy-mono-s text-ink-3">
                {selected.kind} · {selected.lat.toFixed(2)}°, {selected.lon.toFixed(2)}° · weight {selected.weight?.toFixed(2)}
              </p>
            </div>
            <TvButton variant="ghost" size="sm" onClick={() => setSelected(null)}>Close</TvButton>
          </div>
        )}
      </div>

      <p className="tvy-micro text-ink-3">
        Drag to rotate · scroll to zoom · click a node to inspect. WebGL loss, reduced motion and
        low-power devices automatically receive the static projection below — same records, honestly rendered.
      </p>

      <details className="group rounded-[var(--tvy-radius-lg)] border border-line-subtle bg-[var(--tvy-color-surface-panel)]">
        <summary className="tvy-label flex cursor-pointer list-none items-center justify-between px-4 py-3 text-ink-2 transition-colors hover:text-ink">
          Scene dataset — accessible alternative
          <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden className="transition-transform group-open:rotate-180">
            <path d="m2.5 4.5 3.5 3.5 3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </summary>
        <div className="border-t border-line-subtle px-4 py-3">
          <RelayStaticFallback nodes={DEMO_RELAY_NODES} links={DEMO_RELAY_LINKS} height={220} />
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-[13px]" aria-label="Living Relay dataset">
              <thead><tr className="border-b border-line-subtle">
                <th className="tvy-label py-2 text-ink-3">Node</th><th className="tvy-label py-2 text-ink-3">Kind</th>
                <th className="tvy-label py-2 text-ink-3">Lat</th><th className="tvy-label py-2 text-ink-3">Lon</th>
                <th className="tvy-label py-2 text-ink-3">Weight</th>
              </tr></thead>
              <tbody>
                {DEMO_RELAY_NODES.map((n) => (
                  <tr key={n.id} className="border-b border-line-subtle last:border-0">
                    <td className="py-2 text-ink">{n.label}</td>
                    <td className="py-2"><TvBadge tone={n.kind === "incident" ? "warning" : n.kind === "resolved" ? "success" : "neutral"}>{n.kind}</TvBadge></td>
                    <td className="tvy-num py-2 text-ink-2">{n.lat}</td>
                    <td className="tvy-num py-2 text-ink-2">{n.lon}</td>
                    <td className="tvy-num py-2 text-ink-2">{n.weight}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="tvy-micro mt-3 text-ink-3">{DEMO_DATA_NOTE}</p>
        </div>
      </details>
    </div>
  );
}
