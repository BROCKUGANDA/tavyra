"use client";
/**
 * TAVYRA design-system portal — 3D Living Relay view.
 * Dynamically imported (client-only island): Three.js never enters the
 * initial bundle or the server render path.
 */
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { TvBadge, TvButton, TvCard, TvSegmented, SectionHeading } from "@tavyra/components/primitives";
import { useTavyraPrefs } from "@tavyra/theme";
import { LivingRelay3D, RelayStaticFallback, useRelayQuality } from "@tavyra/3d/relay3d";
import type { RelayDataset, RelayNode } from "@tavyra/3d/contracts";
import { DEMO_RELAY_NODES, DEMO_RELAY_LINKS, DEMO_DATA_LABEL, DEMO_DATA_NOTE } from "@/lib/demo-data";
import { ViewFrame } from "@tavyra/layouts/ViewFrame";

const SYNTHETIC_DATASET: RelayDataset = {
  source: "synthetic",
  label: DEMO_DATA_LABEL,
  nodes: DEMO_RELAY_NODES,
  links: DEMO_RELAY_LINKS,
};

export function Relay3DView() {
  const { motionEnabled } = useTavyraPrefs();
  const { quality: deviceQuality, reason } = useRelayQuality();
  const [quality, setQuality] = useState<"high" | "low">(deviceQuality);
  const [qualityNote, setQualityNote] = useState<string | null>(null);
  const [selected, setSelected] = useState<RelayNode | null>(null);
  const [dataset, setDataset] = useState<RelayDataset>(SYNTHETIC_DATASET);
  const [liveNote, setLiveNote] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/relay/dataset", { credentials: "same-origin", cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) return;
        const payload = (await res.json()) as Partial<RelayDataset> | null;
        if (Array.isArray(payload?.nodes) && payload.nodes.length > 0 && Array.isArray(payload.links)) {
          setDataset({
            source: "live",
            label: payload.label ?? "LIVE CASE REGISTRY",
            generatedAt: payload.generatedAt,
            nodes: payload.nodes,
            links: payload.links,
          });
          setLiveNote(null);
        } else {
          setLiveNote("No geocoded cases in the live registry — showing labelled synthetic dataset.");
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  return (
    <ViewFrame>
      <SectionHeading eyebrow="SIGNATURE ENGINE" title="The Living Relay">
        A proprietary Three.js scene: procedural topographic globe (custom GLSL), instanced data nodes,
        flow-shader connection pathways and a fresnel atmosphere. The representation is grounded in the
        loaded dataset —{" "}
        {dataset.source === "live"
          ? <TvBadge tone="success" dot>{dataset.label} · {dataset.nodes.length} nodes</TvBadge>
          : <TvBadge tone="warning">{DEMO_DATA_LABEL}</TvBadge>}{" "}
        — and never fabricates live activity.
      </SectionHeading>

      <TvCard elevation="low" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {dataset.source === "live"
              ? <TvBadge tone="success" dot>{dataset.label} · {dataset.nodes.length} nodes</TvBadge>
              : <TvBadge tone="warning">{DEMO_DATA_LABEL}</TvBadge>}
            <TvBadge tone="neutral">device tier: {quality} — {qualityNote ?? reason}</TvBadge>
          </div>
          <TvSegmented
            label="Render quality"
            value={quality}
            onChange={setQuality}
            options={[{ value: "high", label: "High" }, { value: "low", label: "Low power" }]}
          />
        </div>
        <div className="relative">
          <LivingRelay3D
            nodes={dataset.nodes}
            links={dataset.links}
            motionOn={motionEnabled}
            quality={quality}
            onSelect={setSelected}
            selectedId={selected?.id}
            height={420}
            onQualityChange={(effective, why) => {
              setQuality(effective);
              setQualityNote(why);
            }}
          />
          <AnimatePresence>
            {selected && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                className="tvy-shadow-floating absolute bottom-3 left-3 right-3 flex items-center justify-between gap-3 rounded-[var(--tvy-radius-md)] border border-line bg-elevated px-4 py-3 sm:right-auto sm:w-[380px]"
                role="status"
              >
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-ink">{selected.label}</p>
                  <p className="tvy-mono-s text-ink-3">{selected.kind} · {selected.lat.toFixed(2)}°, {selected.lon.toFixed(2)}° · weight {selected.weight?.toFixed(2)}</p>
                </div>
                <TvButton variant="ghost" size="sm" onClick={() => setSelected(null)}>Close</TvButton>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <p className="tvy-micro text-ink-3">
          Drag to rotate · scroll to zoom · click a node to inspect. The scene is never required for essential operations —
          the same dataset is available below as an accessible table.
        </p>
      </TvCard>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Static fallback — data-grounded projection</h3>
          <RelayStaticFallback nodes={dataset.nodes} links={dataset.links} height={240} />
          <p className="tvy-body-s text-ink-3">
            Shown automatically on WebGL loss (with context-restoration), on devices without WebGL, and whenever reduced
            motion is active. The same records, honestly rendered.
          </p>
        </TvCard>
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Reliability contract</h3>
          <ul className="flex flex-col gap-2 text-[13px] text-ink-2">
            <li>· WebGL loss → static fallback + context-restored recovery.</li>
            <li>· Low-memory / low-power devices → low tier: fewer arcs, capped pixel ratio, smaller geometry.</li>
            <li>· Sustained slow frames (&gt;33ms mean) → automatic one-way downgrade to low tier, announced in the badge.</li>
            <li>· Reduced motion → static composed frame; no rotation, no flow.</li>
            <li>· Hidden tab → render loop pauses (visibility check in every useFrame).</li>
            <li>· Keyboard: dataset table below is the accessible alternative to node inspection.</li>
            <li>· Scene error boundary contains any render failure without touching the application.</li>
          </ul>
        </TvCard>
      </section>

      <TvCard elevation="low" className="flex flex-col gap-3" data-relay-dataset>
        <h3 className="tvy-h4">Scene dataset — accessible alternative</h3>
        {liveNote && <p className="tvy-body-s text-ink-3" role="status">{liveNote}</p>}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]" aria-label="Living Relay dataset">
            <thead><tr className="border-b border-line-subtle">
              <th className="tvy-label py-2 text-ink-3">Node</th><th className="tvy-label py-2 text-ink-3">Kind</th>
              <th className="tvy-label py-2 text-ink-3">Lat</th><th className="tvy-label py-2 text-ink-3">Lon</th>
              <th className="tvy-label py-2 text-ink-3">Weight</th>
            </tr></thead>
            <tbody>
              {dataset.nodes.map((n) => (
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
        <p className="tvy-micro text-ink-3">
          {dataset.source === "live"
            ? `Live dataset — ${dataset.nodes.length} geocoded cases from the case registry${dataset.generatedAt ? ` · generated ${dataset.generatedAt}` : ""}. Coordinates come only from persisted intake geocoding; links connect existing cases that share a category.`
            : DEMO_DATA_NOTE}
        </p>
      </TvCard>
    </ViewFrame>
  );
}
