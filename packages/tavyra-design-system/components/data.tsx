"use client";
/**
 * TAVYRA data components — MetricCard, DataGrid, Timeline, TrendIndicator, SearchPanel.
 * ChartPanel lives in `@tavyra/charts/ChartPanel`.
 */
import { useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { TavyraIcon } from "@tavyra/icons";
import { TvBadge, TvButton, TvCard, TvInput, TvSelect, TvSkeleton, TvIconButton, EmptyState, cx, type BadgeTone } from "./primitives";
import { useMotion } from "@tavyra/motion";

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
  columns, rows, density = "comfortable", loading, empty, onRowClick, selectedId, caption, ariaLabel, renderMobileRow,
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
  /** Optional mobile card renderer; when supplied the table hides below md and cards render instead. */
  renderMobileRow?: (row: T) => ReactNode;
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
      <div className={renderMobileRow ? "hidden overflow-x-auto md:block" : "overflow-x-auto"}>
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
      {renderMobileRow && (
        <ul aria-label={ariaLabel} className="flex flex-col gap-2 p-3 md:hidden">
          {loading && Array.from({ length: 4 }).map((_, i) => (
            <li key={`msk-${i}`}><TvSkeleton className="h-16 w-full" rounded="rounded-[var(--tvy-radius-md)]" /></li>
          ))}
          {!loading && sorted.length === 0 && (
            <li><EmptyState icon="note-inbox" title={empty?.title ?? "No records"} body={empty?.body} /></li>
          )}
          {!loading && sorted.map((row) => {
            const selected = selectedId === row.id;
            const cardClass = cx(
              "w-full rounded-[var(--tvy-radius-md)] border p-3 text-left transition-colors",
              "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--tvy-color-focus-ring)]",
              selected ? "border-line-strong bg-selected" : "border-line-subtle hover:bg-[var(--tvy-color-action-ghost)]",
            );
            return (
              <li key={row.id}>
                {onRowClick ? (
                  <button type="button" onClick={() => onRowClick(row)} aria-current={selected ? "true" : undefined} className={cardClass}>
                    {renderMobileRow(row)}
                  </button>
                ) : (
                  <div className={cardClass}>{renderMobileRow(row)}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------- FilterBuilder ------------------------------ */

export interface FilterRule {
  id: string;
  field: string;
  operator: "eq" | "neq" | "contains" | "gt" | "lt";
  value: string;
}

export interface FilterField {
  id: string;
  label: string;
  type?: "text" | "number" | "select";
  options?: readonly string[];
}

const FILTER_OPERATORS: ReadonlyArray<{ value: FilterRule["operator"]; label: string }> = [
  { value: "contains", label: "contains" },
  { value: "eq", label: "equals" },
  { value: "neq", label: "not equals" },
  { value: "gt", label: "greater than" },
  { value: "lt", label: "less than" },
];

export function FilterBuilder({
  fields,
  rules,
  onChange,
  onApply,
  onClear,
  label = "Filter builder",
}: {
  fields: readonly FilterField[];
  rules: readonly FilterRule[];
  onChange: (rules: FilterRule[]) => void;
  onApply?: () => void;
  onClear?: () => void;
  label?: string;
}) {
  const addRule = () => {
    const first = fields[0];
    if (!first) return;
    const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `rule-${Date.now()}`;
    onChange([...rules, { id, field: first.id, operator: "contains", value: "" }]);
  };
  const updateRule = (id: string, patch: Partial<FilterRule>) => {
    onChange(rules.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };
  return (
    <section aria-label={label} className="flex flex-col gap-3 rounded-[var(--tvy-radius-lg)] border border-line-subtle bg-panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="tvy-label text-ink-2">{label}</p>
        <TvButton variant="secondary" size="sm" onClick={addRule} disabled={fields.length === 0}>Add filter</TvButton>
      </div>
      {rules.length === 0 ? (
        <p className="tvy-body-s text-ink-3">No filters applied. All records are shown.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rules.map((rule, idx) => {
            const field = fields.find((f) => f.id === rule.field);
            const n = idx + 1;
            return (
              <li key={rule.id} className="flex flex-wrap items-end gap-2">
                <TvSelect
                  aria-label={`Filter ${n} field`}
                  value={rule.field}
                  onChange={(e) => updateRule(rule.id, { field: e.target.value })}
                  className="w-40"
                >
                  {fields.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                </TvSelect>
                <TvSelect
                  aria-label={`Filter ${n} operator`}
                  value={rule.operator}
                  onChange={(e) => { const next = e.target.value; const operator: FilterRule["operator"] = next === "eq" || next === "neq" || next === "gt" || next === "lt" ? next : "contains"; updateRule(rule.id, { operator }); }}
                  className="w-36"
                >
                  {FILTER_OPERATORS.map((op) => <option key={op.value} value={op.value}>{op.label}</option>)}
                </TvSelect>
                {field?.type === "select" && field.options ? (
                  <TvSelect
                    aria-label={`Filter ${n} value`}
                    value={rule.value}
                    onChange={(e) => updateRule(rule.id, { value: e.target.value })}
                    className="w-44"
                  >
                    <option value="">Choose…</option>
                    {field.options.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                  </TvSelect>
                ) : (
                  <TvInput
                    aria-label={`Filter ${n} value`}
                    type={field?.type === "number" ? "number" : "text"}
                    value={rule.value}
                    onChange={(e) => updateRule(rule.id, { value: e.target.value })}
                    className="w-44"
                  />
                )}
                <TvButton variant="ghost" size="sm" onClick={() => onChange(rules.filter((r) => r.id !== rule.id))}>Remove</TvButton>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <TvButton variant="primary" size="sm" onClick={onApply} disabled={!onApply}>Apply filters</TvButton>
        <TvButton variant="secondary" size="sm" onClick={onClear} disabled={!onClear}>Clear</TvButton>
      </div>
    </section>
  );
}

/* ------------------------------- EvidenceTable ------------------------------ */

export interface EvidenceRow {
  id: string;
  ref: string;
  kind: string;
  source: string;
  capturedAt: string;
  status: "verified" | "pending" | "failed" | "corroborated";
  confidence: number;
  checksum: string;
}

const EVIDENCE_TONE: Record<EvidenceRow["status"], BadgeTone> = {
  verified: "success",
  pending: "pending",
  failed: "danger",
  corroborated: "info",
};

export function EvidenceTable({
  rows,
  selectedId,
  onSelect,
  caption = "Evidence register",
}: {
  rows: readonly EvidenceRow[];
  selectedId?: string;
  onSelect?: (row: EvidenceRow) => void;
  caption?: string;
}) {
  const columns: GridColumn<EvidenceRow>[] = [
    { key: "ref", header: "Ref", render: (r) => <span className="tvy-mono-s text-ink">{r.ref}</span>, sortValue: (r) => r.ref },
    { key: "kind", header: "Kind", render: (r) => <span className="text-ink-2">{r.kind}</span>, sortValue: (r) => r.kind },
    { key: "source", header: "Source", render: (r) => <span className="text-ink-2">{r.source}</span>, sortValue: (r) => r.source },
    { key: "capturedAt", header: "Captured", render: (r) => <span className="tvy-mono-s text-ink-3">{r.capturedAt}</span>, sortValue: (r) => r.capturedAt },
    { key: "status", header: "Status", render: (r) => <TvBadge tone={EVIDENCE_TONE[r.status]}>{r.status}</TvBadge>, sortValue: (r) => r.status },
    { key: "confidence", header: "Confidence", align: "right", render: (r) => <span className="tvy-num text-ink-2">{Math.round(r.confidence * 100)}%</span>, sortValue: (r) => r.confidence },
    { key: "checksum", header: "Checksum", render: (r) => <span className="tvy-mono-s text-ink-3" title={r.checksum}>{r.checksum.slice(0, 14)}…</span> },
  ];
  return (
    <DataGrid
      ariaLabel={caption}
      caption={caption}
      columns={columns}
      rows={[...rows]}
      density="compact"
      selectedId={selectedId}
      onRowClick={onSelect}
      renderMobileRow={(r) => (
        <span className="flex flex-col gap-1">
          <span className="flex items-center justify-between gap-2">
            <span className="tvy-mono-s text-ink">{r.ref}</span>
            <TvBadge tone={EVIDENCE_TONE[r.status]}>{r.status}</TvBadge>
          </span>
          <span className="text-[13px] text-ink-2">{r.kind} · {r.source}</span>
          <span className="tvy-mono-s text-ink-3">{r.capturedAt} · {Math.round(r.confidence * 100)}% · {r.checksum.slice(0, 14)}…</span>
        </span>
      )}
      empty={{ title: "No evidence records", body: "Evidence attached to a case appears here." }}
    />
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
