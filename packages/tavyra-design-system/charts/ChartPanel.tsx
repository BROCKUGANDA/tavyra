"use client";
/**
 * TAVYRA ChartPanel — recharts instances bound to chart semantic tokens.
 * Every chart ships loading/empty/error states and an accessible data table.
 */
import { useId } from "react";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RTooltip,
  BarChart, Bar,
} from "recharts";
import { TvCard, TvSkeleton, EmptyState, cx } from "@tavyra/components/primitives";
import { chartVar } from "./palette";

export function ChartPanel({
  title, description, series, xKey, yKeys, kind = "area", loading, error, empty, height = 220, footnote,
}: {
  title: string;
  description?: string;
  series: Array<Record<string, string | number>>;
  xKey: string;
  yKeys: string[];
  kind?: "area" | "bar";
  loading?: boolean;
  error?: string;
  empty?: string;
  height?: number;
  footnote?: string;
}) {
  const tableId = useId();
  return (
    <TvCard className="flex flex-col gap-4" elevation="low" padding="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="tvy-h4 text-ink">{title}</h3>
          {description && <p className="tvy-body-s mt-0.5 text-ink-3">{description}</p>}
        </div>
      </div>
      {loading && <TvSkeleton style={{ height }} className="w-full" rounded="rounded-[var(--tvy-radius-md)]" />}
      {!loading && error && (
        <EmptyState icon="sys-dot-crit" title="Chart unavailable" body={error} />
      )}
      {!loading && !error && series.length === 0 && (
        <EmptyState icon="ana-line" title="No data for this period" body={empty} />
      )}
      {!loading && !error && series.length > 0 && (
        <>
          <div style={{ height }} role="img" aria-describedby={tableId} aria-label={`${title}. ${description ?? ""} Values follow in the data table.`}>
            <ResponsiveContainer width="100%" height="100%">
              {kind === "area" ? (
                <AreaChart data={series} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke="var(--tvy-color-chart-grid)" vertical={false} />
                  <XAxis dataKey={xKey} tick={{ fontSize: 10, fill: "var(--tvy-color-chart-axis)", fontFamily: "var(--tvy-typography-family-mono)" }} axisLine={{ stroke: "var(--tvy-color-chart-grid)" }} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "var(--tvy-color-chart-axis)", fontFamily: "var(--tvy-typography-family-mono)" }} axisLine={false} tickLine={false} />
                  <RTooltip
                    cursor={{ stroke: "var(--tvy-color-border-strong)", strokeDasharray: "3 3" }}
                    contentStyle={{
                      background: "var(--tvy-color-surface-elevated)", border: "1px solid var(--tvy-color-border-default)",
                      borderRadius: 10, fontSize: 12, color: "var(--tvy-color-text-primary)",
                    }}
                    labelStyle={{ color: "var(--tvy-color-text-muted)", fontSize: 10 }}
                  />
                  {yKeys.map((k, i) => (
                    <Area key={k} type="monotone" dataKey={k} stroke={chartVar((i % 8) + 1)} fill={chartVar((i % 8) + 1)} fillOpacity={0.14} strokeWidth={2} dot={false} activeDot={{ r: 3 }} animationDuration={520} animationEasing="ease-out" />
                  ))}
                </AreaChart>
              ) : (
                <BarChart data={series} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke="var(--tvy-color-chart-grid)" vertical={false} />
                  <XAxis dataKey={xKey} tick={{ fontSize: 10, fill: "var(--tvy-color-chart-axis)", fontFamily: "var(--tvy-typography-family-mono)" }} axisLine={{ stroke: "var(--tvy-color-chart-grid)" }} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "var(--tvy-color-chart-axis)", fontFamily: "var(--tvy-typography-family-mono)" }} axisLine={false} tickLine={false} />
                  <RTooltip
                    cursor={{ fill: "var(--tvy-color-action-ghost)" }}
                    contentStyle={{
                      background: "var(--tvy-color-surface-elevated)", border: "1px solid var(--tvy-color-border-default)",
                      borderRadius: 10, fontSize: 12, color: "var(--tvy-color-text-primary)",
                    }}
                    labelStyle={{ color: "var(--tvy-color-text-muted)", fontSize: 10 }}
                  />
                  {yKeys.map((k, i) => (
                    <Bar key={k} dataKey={k} fill={chartVar((i % 8) + 1)} radius={[3, 3, 0, 0]} animationDuration={520} maxBarSize={28} />
                  ))}
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
          <table id={tableId} className="sr-only">
            <caption>{title} — underlying data</caption>
            <thead><tr><th scope="col">{xKey}</th>{yKeys.map((k) => <th key={k} scope="col">{k}</th>)}</tr></thead>
            <tbody>
              {series.map((row, i) => (
                <tr key={i}><th scope="row">{row[xKey]}</th>{yKeys.map((k) => <td key={k}>{String(row[k])}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {footnote && <p className="tvy-micro text-ink-3">{footnote}</p>}
    </TvCard>
  );
}
