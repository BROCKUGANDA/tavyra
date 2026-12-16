"use client";
/**
 * TAVYRA — Outcome analytics (VECTRA's surface).
 *
 * Verification quality, throughput and case-mix intelligence over the labelled
 * demonstration dataset. Every chart answers a decision question — none exist
 * for decoration.
 */
import { useEffect, useState } from "react";
import { ChartPanel } from "@tavyra/charts/ChartPanel";
import { DataGrid, MetricCard, TrendIndicator, type GridColumn } from "@tavyra/components/data";
import { VerificationReceipt, IntegrationStatus } from "@tavyra/components/domain";
import { TvBadge, TvCard, TvSegmented, EmptyState } from "@tavyra/components/primitives";
import { TavyraIcon } from "@tavyra/icons";
import { RelayGlyph } from "@tavyra/glyphs";
import { useHaptics } from "@tavyra/haptics";
import {
  DEMO_CASES, DEMO_CATEGORY_LOAD, DEMO_CONNECTORS, DEMO_TREND, DEMO_DATA_LABEL,
} from "@/lib/demo-data";

type Window = "8w" | "4w";

const WINDOWS: Array<{ value: Window; label: string }> = [
  { value: "8w", label: "8 weeks" },
  { value: "4w", label: "4 weeks" },
];

const METRICS = [
  { label: "Verification rate", value: "92%", delta: { value: 4, period: "prev week" }, icon: "evidence-fingerprint", hint: "Share of resolutions passing VERA review" },
  { label: "Resolution throughput", value: "36/wk", delta: { value: 12, period: "prev week" }, icon: "chain-confirm" },
  { label: "Median verification time", value: "3.1s", delta: { value: -6, period: "prev week" }, icon: "int-sync", hint: "Agent assessment latency, p50" },
  { label: "Evidence acceptance", value: "89%", delta: { value: 2, period: "prev week" }, icon: "evidence-scan" },
];

interface LiveSummary {
  totals: { cases: number; resolved: number; inFlight: number; duplicatesFlagged: number; verifiedResolutions: number };
  byCategory: Array<{ category: string; count: number }>;
  duplicateRate: number;
  medianIntakeToExecutionMinutes: number | null;
  medianIntakeToResolutionMinutes: number | null;
  generatedAt: string;
}

const fmtMinutes = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${v} min`);

export function AnalyticsView() {
  const { haptic } = useHaptics();
  const [win, setWin] = useState<Window>("8w");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [live, setLive] = useState<LiveSummary | null>(null);
  const [liveState, setLiveState] = useState<"loading" | "ready" | "staff-only" | "error">("loading");

  // Live registry aggregates (/api/analytics/summary, staff-only). The demo
  // dataset below stays clearly labelled; this band is real recorded data.
  useEffect(() => {
    let alive = true;
    fetch("/api/analytics/summary", { headers: { accept: "application/json" } })
      .then(async (response) => {
        if (!alive) return;
        if (response.status === 403) { setLiveState("staff-only"); return; }
        if (!response.ok) { setLiveState("error"); return; }
        const data = (await response.json()) as LiveSummary;
        if (!alive) return;
        setLive(data);
        setLiveState("ready");
      })
      .catch(() => { if (alive) setLiveState("error"); });
    return () => { alive = false; };
  }, []);

  const trend = win === "4w" ? DEMO_TREND.slice(-4) : DEMO_TREND;

  const cols: GridColumn<(typeof DEMO_CASES)[number]>[] = [
    { key: "ref", header: "Reference", render: (r) => <span className="tvy-mono-s text-ink">{r.ref}</span>, sortValue: (r) => r.ref },
    { key: "title", header: "Case", render: (r) => <span className="text-ink-2">{r.title}</span> },
    { key: "category", header: "Category", render: (r) => <span className="text-ink-2">{r.category}</span> },
    { key: "confidence", header: "Confidence", render: (r) => <span className="tvy-num text-ink">{Math.round(r.confidence * 100)}%</span>, sortValue: (r) => r.confidence },
  ];

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="tvy-micro text-ink-3">IMPACT INTELLIGENCE · VECTRA</p>
          <h1 className="tvy-h2 text-ink">Analytics</h1>
          <p className="tvy-body-s mt-1 max-w-[72ch] text-ink-2">
            Aggregates only — analytics read verified records and never touch operational internals.
            Trends exist to move decisions: staffing the review desk, tuning intake, scheduling maintenance.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <TvSegmented label="Trend window" options={WINDOWS} value={win} onChange={(v) => { setWin(v); haptic("selection"); }} />
          <TvBadge tone="warning" dot>{DEMO_DATA_LABEL}</TvBadge>
        </div>
      </header>

      <section aria-label="Live registry summary">
        <TvCard elevation="low" padding="p-5" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="tvy-h4">Live registry</h3>
            {liveState === "ready" && <TvBadge tone="success" dot>live data · real records</TvBadge>}
            {liveState === "loading" && <TvBadge tone="neutral" dot>loading live aggregates…</TvBadge>}
            {liveState === "staff-only" && <TvBadge tone="warning" dot>staff-only</TvBadge>}
            {liveState === "error" && <TvBadge tone="warning" dot>live aggregates unavailable</TvBadge>}
            {live && <span className="tvy-micro text-ink-3">generated {new Date(live.generatedAt).toLocaleString()}</span>}
          </div>
          {liveState === "ready" && live ? (
            <>
              <dl className="grid grid-cols-2 gap-4 lg:grid-cols-5">
                {[
                  { k: "Cases in registry", v: String(live.totals.cases) },
                  { k: "Resolved", v: String(live.totals.resolved) },
                  { k: "Duplicates flagged", v: `${live.totals.duplicatesFlagged} (${Math.round(live.duplicateRate * 100)}%)` },
                  { k: "Median intake → execution", v: fmtMinutes(live.medianIntakeToExecutionMinutes) },
                  { k: "Median intake → resolution", v: fmtMinutes(live.medianIntakeToResolutionMinutes) },
                ].map((s) => (
                  <div key={s.k}>
                    <dd className="tvy-num text-[20px] font-semibold text-ink">{s.v}</dd>
                    <dt className="tvy-micro mt-0.5 text-ink-3">{s.k}</dt>
                  </div>
                ))}
              </dl>
              {live.byCategory.length > 0 && (
                <p className="tvy-body-s text-ink-2">
                  Top categories: {live.byCategory.slice(0, 3).map((c) => `${c.category} (${c.count})`).join(" · ")}
                </p>
              )}
            </>
          ) : (
            <p className="tvy-body-s text-ink-2">
              {liveState === "staff-only"
                ? "Live aggregates are staff-only (analyst, operator and command roles) so registry internals stay protected. The labelled demonstration dataset below remains available on this surface."
                : "Live aggregates could not be loaded on this surface right now. The labelled demonstration dataset below remains available."}
            </p>
          )}
        </TvCard>
      </section>

      <section aria-label="Verification metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {METRICS.map((m) => <MetricCard key={m.label} metric={m} />)}
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartPanel title="Reports vs verified resolutions" description={`Weekly trend (${win === "4w" ? "last 4" : "last 8"} weeks, demo)`} series={trend} xKey="week" yKeys={["reports", "resolutions"]} />
        <ChartPanel title="Case load by category" description="Distribution (demo)" series={DEMO_CATEGORY_LOAD} xKey="category" yKeys={["cases"]} kind="bar" />
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <TvCard elevation="low" className="flex flex-col gap-3 xl:col-span-2">
          <h3 className="tvy-h4">Case confidence directory</h3>
          <DataGrid
            ariaLabel="Case confidence directory"
            caption="Synthetic case confidence (read-only)"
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
            <h3 className="tvy-h4">Throughput trend</h3>
            <TrendIndicator value={18} period="verified resolutions vs previous week" />
          </TvCard>
          <TvCard elevation="low" className="flex flex-col gap-3">
            <h3 className="tvy-h4">Verification receipts</h3>
            <VerificationReceipt id="ASM-3301" verifiedAt="12:07" verifier="VERA" method="provenance cross-check" result="passed" />
            <VerificationReceipt id="ASM-3297" verifiedAt="11:42" verifier="VERA" method="duplicate resistance" result="passed" />
          </TvCard>
          <TvCard elevation="low" className="flex flex-col gap-3">
            <h3 className="tvy-h4">Pipeline states</h3>
            <ul className="flex flex-col gap-2">
              {DEMO_CONNECTORS.slice(0, 4).map((c) => (
                <li key={c.name} className="flex items-center justify-between gap-2 rounded-[var(--tvy-radius-md)] border border-line-subtle bg-[var(--tvy-color-surface-workspace)] px-3 py-2">
                  <span className="min-w-0 truncate text-[13px] text-ink-2">{c.name}</span>
                  <IntegrationStatus state={c.state} />
                </li>
              ))}
            </ul>
          </TvCard>
        </div>
      </section>

      <TvCard elevation="low" padding="p-5" className="tvy-mat-atmos flex flex-col gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-accent-text">
            <RelayGlyph glyph="impact-pulse" size={16} />
          </span>
          <h3 className="tvy-h4">How to read these numbers</h3>
        </div>
        <p className="tvy-body-s max-w-[90ch] leading-[1.6] text-ink-2">
          Verification rate and evidence acceptance describe the relay&apos;s discipline, not the city&apos;s.
          Throughput rises when intake is legible and approvals are timely — which is why the queue metrics live
          beside the approval surface rather than here. Aggregates are re-derived from anchored records, so the
          analytics layer cannot drift from the ledger.
        </p>
        <div className="flex flex-wrap gap-2">
          <TvBadge tone="info" icon="ana-donut">aggregates from anchored records</TvBadge>
          <TvBadge tone="neutral" icon="sec-lock">no operational internals</TvBadge>
          <TvBadge tone="success" icon="evidence-fingerprint">VERA-reviewed only</TvBadge>
        </div>
      </TvCard>
    </div>
  );
}
