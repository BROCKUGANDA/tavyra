"use client";
/**
 * TAVYRA data components — MetricCard, DataGrid, Timeline, ChartPanel.
 * Charts are recharts instances bound to chart tokens; every chart ships
 * with loading/empty/error states and an accessible text alternative.
 */
import { useId, useMemo, useState, type ReactNode } from "react";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RTooltip,
  BarChart, Bar,
} from "recharts";
import { AnimatePresence, motion } from "framer-motion";
import { TavyraIcon } from "@tavyra/icons";
import { TvBadge, TvCard, TvSkeleton, TvIconButton, EmptyState, cx, type BadgeTone } from "./primitives";
import { useMotion } from "./motion";

/* -------------------------------- MetricCard -------------------------------- */

export interface Metric {
  label: string;
  value: string;
  /** Delta vs. an explicitly defined previous period; undefined when no baseline exists. */
  delta?: { value: number; period: string; direction?: "up" | "down" };
  tone?: BadgeTone;
  icon?: string;
  hint?: string;
}

function AnimatedNumber({ value }: { value: string }) {
  const { enabled } = useMotion();
  return (
    <motion.span
      key={value}
      initial={enabled ? { opacity: 0.35, y: 4 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, ease: [0.3, 0, 0.2, 1] }}
      className="tvy-num inline-block"
    >
      {value}
    </motion.span>
  );
}

export function MetricCard({ metric, loading }: { metric: Metric; loading?: boolean }) {
  const deltaTone: BadgeTone = !metric.delta ? "neutral" : metric.delta.value > 0 ? "success" : metric.delta.value < 0 ? "danger" : "neutral";
  return (
    <TvCard className="flex flex-col gap-3" elevation="low" padding="p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="tvy-label text-ink-2">{metric.label}</span>
        {metric.icon && <TavyraIcon name={metric.icon} size={16} className="text-ink-3" />}
      </div>
      {loading ? (
        <TvSkeleton className="h-8 w-24" />
      ) : (
        <div className="flex items-baseline gap-3">
          <span className="font-display text-[26px] font-semibold leading-none text-ink">
            <AnimatedNumber value={metric.value} />
          </span>
          {metric.delta && (
            <TvBadge tone={deltaTone} mono>
              {metric.delta.value > 0 ? "↑" : metric.delta.value < 0 ? "↓" : "→"} {Math.abs(metric.delta.value)}% vs {metric.delta.period}
            </TvBadge>
          )}
        </div>
      )}
      {metric.hint && <p className="tvy-micro text-ink-3">{metric.hint}</p>}
    </TvCard>
  );
}

/* ---------------------------------- DataGrid -------------------------------- */

export interface GridColumn<T> {
  key: string;
  header: string;
  width?: string;
  align?: "left" | "right" | "center";
  render: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number;
}

export function DataGrid<T extends { id: string }>({
  columns, rows, density = "comfortable", loading, empty, onRowClick, selectedId, caption, ariaLabel,
}: {
  columns: GridColumn<T>[];
  rows: T[];
  density?: "comfortable" | "compact" | "dense";
  loading?: boolean;
  empty?: { title: string; body?: string };
  onRowClick?: (row: T) => void;
  selectedId?: string;
  caption?: string;
  ariaLabel: string;
}) {
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return rows;
    return [...rows].sort((a, b) => {
      const va = col.sortValue!(a); const vb = col.sortValue!(b);
      return (va < vb ? -1 : va > vb ? 1 : 0) * sort.dir;
    });
  }, [rows, sort, columns]);

  const rowH = density === "comfortable" ? "h-12" : density === "compact" ? "h-10" : "h-8";

  return (
    <div className="overflow-hidden rounded-[var(--tvy-radius-lg)] border border-line-subtle bg-panel">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left" aria-label={ariaLabel}>
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr className="border-b border-line-subtle bg-[var(--tvy-color-surface-workspace)]">
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  style={{ width: c.width }}
                  className={cx(
                    "tvy-label whitespace-nowrap px-3 py-2.5 text-ink-3",
                    c.align === "right" && "text-right", c.align === "center" && "text-center"
                  )}
                  aria-sort={sort?.key === c.key ? (sort.dir === 1 ? "ascending" : "descending") : undefined}
                >
                  {c.sortValue ? (
                    <button
                      onClick={() => setSort((s) => (s?.key === c.key ? { key: c.key, dir: s.dir === 1 ? -1 : 1 } : { key: c.key, dir: 1 }))}
                      className="inline-flex items-center gap-1 hover:text-ink focus-visible:outline-2 focus-visible:outline-[var(--tvy-color-focus-ring)]"
                    >
                      {c.header}
                      <TavyraIcon name="ana-trend" size={10} className={sort?.key === c.key ? "text-accent-text" : "opacity-0 group-hover:opacity-50"} />
                    </button>
                  ) : c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading &&
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={`sk-${i}`} className={cx("border-b border-line-subtle", rowH)}>
                  {columns.map((c) => (
                    <td key={c.key} className="px-3"><TvSkeleton className="h-3.5 w-full max-w-[160px]" rounded="rounded" /></td>
                  ))}
                </tr>
              ))}
            {!loading && sorted.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="p-4">
                  <EmptyState icon="note-inbox" title={empty?.title ?? "No records"} body={empty?.body} />
                </td>
              </tr>
            )}
            {!loading &&
              sorted.map((row, idx) => (
                <tr
                  key={row.id}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={onRowClick ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onRowClick(row); } } : undefined}
                  aria-selected={selectedId === row.id}
                  className={cx(
                    "border-b border-line-subtle transition-colors last:border-0",
                    rowH, onRowClick && "cursor-pointer",
                    selectedId === row.id ? "bg-selected" : "hover:bg-[var(--tvy-color-action-ghost)]",
                    "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--tvy-color-focus-ring)]"
                  )}
                  style={{ animationDelay: `${Math.min(idx * 30, 240)}ms` }}
                >
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      className={cx(
                        "whitespace-nowrap px-3 text-[13px] text-ink-2",
                        c.align === "right" && "text-right", c.align === "center" && "text-center"
                      )}
                    >
                      {c.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------------------------- Timeline -------------------------------- */

export interface TimelineEvent {
  id: string;
  title: string;
  meta?: string;
  tone?: BadgeTone;
  glyph?: string;
  body?: string;
  monoRef?: string;
}

export function Timeline({ events, glyphMode }: { events: TimelineEvent[]; glyphMode?: boolean }) {
  const { enabled } = useMotion();
  return (
    <ol className="relative flex flex-col gap-5 pl-6" aria-label="Case history">
      <span aria-hidden className="absolute bottom-2 left-[4.5px] top-2 w-0.5 rounded bg-[var(--tvy-color-border-divider)]" />
      <AnimatePresence initial={enabled}>
        {events.map((e, i) => (
          <motion.li
            key={e.id}
            initial={enabled ? { opacity: 0, x: -6 } : false}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.24, ease: [0, 0, 0.2, 1], delay: enabled ? Math.min(i * 0.05, 0.3) : 0 }}
            className="relative"
          >
            <span className={cx(
              "absolute -left-6 top-0.5 flex h-2.5 w-2.5 items-center justify-center rounded-full border-2 bg-panel",
              e.tone === "success" ? "border-ok" : e.tone === "warning" ? "border-warn" : e.tone === "danger" ? "border-crit" : e.tone === "info" ? "border-info" : "border-line-strong"
            )} />
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="text-[13px] font-semibold text-ink">{e.title}</p>
              {e.meta && <span className="tvy-mono-s text-ink-3">{e.meta}</span>}
              {e.tone && <TvBadge tone={e.tone}>{e.tone}</TvBadge>}
            </div>
            {e.body && <p className="mt-1 max-w-[64ch] text-[12.5px] leading-[1.5] text-ink-2">{e.body}</p>}
            {e.monoRef && <p className="tvy-mono-s mt-1 text-ink-3">{e.monoRef}</p>}
          </motion.li>
        ))}
      </AnimatePresence>
    </ol>
  );
}

/* --------------------------------- ChartPanel ------------------------------- */

const CHART_VAR = (n: number) => `var(--tvy-color-chart-series${n})`;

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
                    <Area key={k} type="monotone" dataKey={k} stroke={CHART_VAR((i % 8) + 1)} fill={CHART_VAR((i % 8) + 1)} fillOpacity={0.14} strokeWidth={2} dot={false} activeDot={{ r: 3 }} animationDuration={520} animationEasing="ease-out" />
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
                    <Bar key={k} dataKey={k} fill={CHART_VAR((i % 8) + 1)} radius={[3, 3, 0, 0]} animationDuration={520} maxBarSize={28} />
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

/* -------------------------------- TrendIndicator ---------------------------- */

export function TrendIndicator({ value, period }: { value: number; period: string }) {
  const tone: BadgeTone = value > 0 ? "success" : value < 0 ? "danger" : "neutral";
  return (
    <span className="inline-flex items-center gap-1.5">
      <TvBadge tone={tone} mono>{value > 0 ? "↑" : value < 0 ? "↓" : "→"} {Math.abs(value)}%</TvBadge>
      <span className="tvy-micro text-ink-3">vs {period}</span>
    </span>
  );
}

/* --------------------------------- SearchPanel ------------------------------ */

export function SearchPanel({ value, onChange, placeholder = "Search…" }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="relative flex-1">
      <span className="sr-only">Search</span>
      <TavyraIcon name="gov-audit" size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-[var(--tvy-radius-md)] border border-line bg-[var(--tvy-color-surface-sunken)] pl-9 pr-3 text-[13px] text-ink placeholder:text-ink-3 focus-visible:outline-2 focus-visible:outline-[var(--tvy-color-focus-ring)]"
      />
    </label>
  );
}
