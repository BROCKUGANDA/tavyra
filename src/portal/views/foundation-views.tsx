"use client";
/**
 * TAVYRA design-system portal — foundation views:
 * Overview · Foundations · Themes · Colors · Typography
 */
import { useState } from "react";
import { THEMES, THEME_NAMES, type TavyraThemeName } from "@tavyra/generated/tokens";
import { TavyraIcon, ICON_COUNT } from "@tavyra/icons";
import { GLYPHS } from "@tavyra/glyphs";
import {
  SectionHeading, TvCard, TvBadge, TvSegmented, TvButton, TvSwitch, TokenChip, cx,
} from "@tavyra/components/primitives";
import { useTavyraPrefs } from "@tavyra/theme";
import { EmblemMark, Wordmark } from "@tavyra/components/navigation";
import { ViewFrame } from "@tavyra/layouts/ViewFrame";

/* ================================= OVERVIEW ================================= */

export function OverviewView({ onNavigate }: { onNavigate: (v: string) => void }) {
  const stats = [
    { label: "Canonical token source", value: "3 tiers · DTCG", icon: "ana-donut" },
    { label: "Operating environments", value: "3 themes", icon: "a11y-contrast" },
    { label: "Original icons", value: `${ICON_COUNT} glyphs`, icon: "nav-grid" },
    { label: "Relay glyphs", value: `${GLYPHS.length} marks`, icon: "agent-core" },
  ];
  return (
    <ViewFrame>
      {/* Identity hero */}
      <section className="tvy-grad-abyss tvy-shadow-medium relative overflow-hidden rounded-[var(--tvy-radius-2xl)] border border-line-subtle p-8 md:p-12">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              "radial-gradient(60% 80% at 85% 15%, color-mix(in srgb, var(--tvy-color-brand-accent) 14%, transparent) 0%, transparent 60%), radial-gradient(40% 60% at 10% 90%, color-mix(in srgb, var(--tvy-color-signal-ai) 10%, transparent) 0%, transparent 55%)",
          }}
        />
        <div className="relative flex flex-col gap-6">
          <div className="flex items-center gap-4">
            <span className="text-[color:var(--tvy-color-brand-accent)]"><EmblemMark size={56} /></span>
            <div>
              <p className="tvy-micro text-[color:var(--tvy-color-brand-accenttext)]">THE LIVING RELAY · DESIGN SYSTEM</p>
              <h1 className="tvy-display-l text-ink">TAVYRA</h1>
              <p className="tvy-body-l text-ink-2">Civic intelligence infrastructure with an authored visual identity.</p>
            </div>
          </div>
          <p className="tvy-measure tvy-body-m text-ink-2">
            Every asset in this system is original and traceable: the emblem is computed vector geometry,
            the logotype is generated from the licensed Sora typeface, the icons and glyphs are hand-authored
            SVG constructions, the materials are token-driven CSS, and the Living Relay is a proprietary
            Three.js scene bound to real application data. No AI-generated imagery, no stock art, no recoloured kits.
          </p>
          <div className="flex flex-wrap gap-2">
            <TvButton variant="primary" icon="nav-route" onClick={() => onNavigate("foundations")}>Explore foundations</TvButton>
            <TvButton variant="accentOutline" icon="agent-core" onClick={() => onNavigate("admin/3d")}>See the Living Relay</TvButton>
            <TvButton variant="secondary" icon="evidence-chain" onClick={() => onNavigate("assets")}>Asset provenance</TvButton>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="System statistics">
        {stats.map((s) => (
          <TvCard key={s.label} elevation="low" padding="p-5" className="flex items-center gap-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-[var(--tvy-radius-lg)] border border-line bg-[var(--tvy-color-surface-workspace)] text-accent-text">
              <TavyraIcon name={s.icon} size={20} />
            </span>
            <div>
              <p className="text-[20px] font-semibold text-ink">{s.value}</p>
              <p className="tvy-micro text-ink-3">{s.label}</p>
            </div>
          </TvCard>
        ))}
      </section>

      {/* Principles */}
      <section className="flex flex-col gap-5">
        <SectionHeading eyebrow="GOVERNANCE" title="Operating principles">
          Tokens are the single source of truth. Components consume semantic roles — never raw hex values.
          AI coding assistance implemented the system; the artwork itself is deliberately art-directed,
          authored geometry that the team reviews and refines. Traceability lives in the asset registry.
        </SectionHeading>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            { t: "Semantic, not component-named", d: "color.text.muted and color.surface.panel — meaning-driven roles resolve per theme.", i: "ana-donut" },
            { t: "Motion explains relationships", d: "Every animation answers where information came from and where it is going.", i: "a11y-motion" },
            { t: "Evidence before assumptions", d: "Visuals are grounded in actual application data. The relay never fabricates activity.", i: "evidence-scan" },
          ].map((p) => (
            <TvCard key={p.t} elevation="low" padding="p-5" className="flex flex-col gap-2.5">
              <TavyraIcon name={p.i} size={18} className="text-accent-text" />
              <h3 className="text-[14px] font-semibold text-ink">{p.t}</h3>
              <p className="tvy-body-s leading-[1.55] text-ink-2">{p.d}</p>
            </TvCard>
          ))}
        </div>
      </section>
    </ViewFrame>
  );
}

/* ================================ FOUNDATIONS ================================ */

const SPACE_SCALE = [0, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 128];
const RADII = [4, 6, 10, 14, 20, 28, 999];
const Z_SCALE = ["base", "elevated", "sticky", "header", "sidebar", "popover", "dropdown", "drawer", "modal", "toast", "critical"];
const BREAKPOINTS = [
  ["xs", 360, "Small phones"], ["sm", 480, "Mobile"], ["md", 768, "Tablet"],
  ["lg", 1024, "Laptop"], ["xl", 1280, "Desktop"], ["2xl", 1440, "Wide"], ["3xl", 1728, "Ultra-wide"],
];

export function FoundationsView() {
  const [density, setDensity] = useState<"comfortable" | "compact" | "dense">("comfortable");
  return (
    <ViewFrame>
      <SectionHeading eyebrow="SPACING · GEOMETRY · DEPTH" title="Foundations">
        An eight-point base spacing system with controlled four-point exceptions (4/12/20). One geometry
        language: shared radii, border widths, elevation layers and breakpoints across every surface.
      </SectionHeading>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <TvCard elevation="low" className="flex flex-col gap-4">
          <h3 className="tvy-h4">Spacing scale</h3>
          <div className="flex flex-col gap-1.5">
            {SPACE_SCALE.map((sp) => (
              <div key={sp} className="flex items-center gap-3">
                <span className="tvy-mono-s w-10 text-right text-ink-3">{sp}</span>
                <div className="h-3 rounded-[2px] bg-accent" style={{ width: Math.max(sp, 4) }} />
                {sp === 4 || sp === 12 || sp === 20 ? <TvBadge tone="pending">4pt exception</TvBadge> : null}
              </div>
            ))}
          </div>
        </TvCard>

        <div className="flex flex-col gap-4">
          <TvCard elevation="low" className="flex flex-col gap-4">
            <h3 className="tvy-h4">Corner radii</h3>
            <div className="flex flex-wrap items-end gap-3">
              {RADII.map((r) => (
                <div key={r} className="flex flex-col items-center gap-1.5">
                  <div
                    className="h-14 w-16 border-2 border-accent bg-accent-subtle"
                    style={{ borderRadius: Math.min(r, 28) }}
                  />
                  <span className="tvy-mono-s text-ink-3">{r === 999 ? "pill" : r}</span>
                </div>
              ))}
            </div>
          </TvCard>
          <TvCard elevation="low" className="flex flex-col gap-3">
            <h3 className="tvy-h4">Border widths</h3>
            <div className="flex flex-col gap-2.5">
              {["hairline 1px", "strong 1.5px", "focus 2px"].map((b) => (
                <div key={b} className="flex items-center gap-3">
                  <span className="tvy-mono-s w-20 text-ink-3">{b}</span>
                  <div className="flex-1 border-t" style={{ borderWidth: b.startsWith("hairline") ? 1 : b.startsWith("strong") ? 1.5 : 2, borderColor: "var(--tvy-color-border-default)" }} />
                </div>
              ))}
            </div>
          </TvCard>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <TvCard elevation="low" className="flex flex-col gap-4">
          <h3 className="tvy-h4">Elevation ladder</h3>
          <div className="grid grid-cols-3 gap-3">
            {(["flat", "low", "medium", "high", "floating", "modal"] as const).map((e) => (
              <div key={e} className={cx(
                "flex h-16 items-center justify-center rounded-[var(--tvy-radius-md)] border border-line-subtle bg-panel",
                e === "flat" && "tvy-shadow-flat", e === "low" && "tvy-shadow-low", e === "medium" && "tvy-shadow-medium",
                e === "high" && "tvy-shadow-high", e === "floating" && "tvy-shadow-floating", e === "modal" && "tvy-shadow-modal"
              )}>
                <span className="tvy-micro text-ink-3">{e}</span>
              </div>
            ))}
          </div>
          <p className="tvy-body-s text-ink-3">Dark themes carry hierarchy with layered surface values plus restrained shadows; borders always participate.</p>
        </TvCard>

        <TvCard elevation="low" className="flex flex-col gap-4">
          <h3 className="tvy-h4">Z-index architecture</h3>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1.5">
            {Z_SCALE.map((z, i) => (
              <div key={z} className="flex items-center justify-between">
                <span className="tvy-mono-s text-ink-2">{z}</span>
                <span className="tvy-num text-[12px] text-ink-3">{i * 10}</span>
              </div>
            ))}
          </div>
          <p className="tvy-body-s text-ink-3">No arbitrary z-index values are permitted without architectural justification.</p>
        </TvCard>
      </section>

      <TvCard elevation="low" className="flex flex-col gap-4">
        <h3 className="tvy-h4">Breakpoints & containers</h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <table className="w-full text-left text-[13px]" aria-label="Responsive breakpoints">
            <thead><tr className="border-b border-line-subtle"><th className="tvy-label py-2 text-ink-3">Name</th><th className="tvy-label py-2 text-ink-3">px</th><th className="tvy-label py-2 text-ink-3">Target</th></tr></thead>
            <tbody>
              {BREAKPOINTS.map(([n, px, t]) => (
                <tr key={n as string} className="border-b border-line-subtle last:border-0">
                  <td className="tvy-mono-s py-2 text-ink">{n}</td>
                  <td className="tvy-num py-2 text-ink-2">{px}</td>
                  <td className="py-2 text-ink-2">{t}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex flex-col gap-2">
            {[["Narrow reading", 720], ["Standard", 1120], ["Wide", 1320], ["Operations", 1600]].map(([n, w]) => (
              <div key={n as string} className="flex items-center gap-3">
                <span className="tvy-micro w-24 text-ink-3">{n}</span>
                <div className="h-6 rounded-[var(--tvy-radius-sm)] border border-accent/50 bg-accent-subtle" style={{ width: `${((w as number) / 1600) * 100}%` }} />
                <span className="tvy-num text-[11px] text-ink-3">{w}px</span>
              </div>
            ))}
          </div>
        </div>
      </TvCard>

      <TvCard elevation="low" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="tvy-h4">Data table density</h3>
          <TvSegmented
            label="Table density"
            value={density}
            onChange={setDensity}
            options={[{ value: "comfortable", label: "Comfortable" }, { value: "compact", label: "Compact" }, { value: "dense", label: "Dense" }]}
          />
        </div>
        <div className="overflow-hidden rounded-[var(--tvy-radius-md)] border border-line-subtle">
          {[0, 1, 2].map((i) => (
            <div key={i} className={cx(
              "flex items-center gap-4 border-b border-line-subtle px-3 last:border-0",
              density === "comfortable" ? "h-12" : density === "compact" ? "h-10" : "h-8"
            )}>
              <span className="tvy-mono-s text-ink-3">ROW-{i + 1}</span>
              <span className="text-[13px] text-ink-2">Sample operational record</span>
              <TvBadge tone="neutral" className="ml-auto">row height {density === "comfortable" ? 48 : density === "compact" ? 40 : 32}px</TvBadge>
            </div>
          ))}
        </div>
      </TvCard>
    </ViewFrame>
  );
}

/* ================================== THEMES ================================== */

export function ThemesView() {
  const { theme, setTheme } = useTavyraPrefs();
  const meta: Record<TavyraThemeName, { desc: string; appearance: string; usage: string }> = {
    abyss: { desc: "Deep navy canvases, mineral teal actions, restrained coral and amber light.", appearance: "dark", usage: "Primary operations environment." },
    porcelain: { desc: "Parchment canvases, deep navy typography, deep-teal actions, botanical status.", appearance: "light", usage: "Executive and public-facing." },
    obsidian: { desc: "Maximum separation, explicit borders, highly legible status, controlled lighting.", appearance: "dark", usage: "High-contrast command mode." },
  };
  return (
    <ViewFrame>
      <SectionHeading eyebrow="OPERATING ENVIRONMENTS" title="Themes">
        Three fully-developed environments — not background colour switches. Each theme resolves every
        semantic role: surfaces, text, borders, actions, status, signals, charts, maps and overlays.
        Previews below render live tokens in place via cascading <code className="tvy-mono-s">[data-theme]</code> scopes.
      </SectionHeading>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {THEME_NAMES.map((t) => (
          <div key={t} data-theme={t} className="tvy-shadow-low flex flex-col gap-4 rounded-[var(--tvy-radius-xl)] border border-line-subtle bg-canvas p-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="tvy-h3 text-ink">{meta[t] && t.toUpperCase()}</h3>
                <p className="tvy-micro text-ink-3">{meta[t].appearance} environment</p>
              </div>
              {theme === t ? <TvBadge tone="accent" dot>active</TvBadge> : <TvButton variant="secondary" size="sm" onClick={() => setTheme(t)}>Apply</TvButton>}
            </div>
            <p className="tvy-body-s text-ink-2">{meta[t].desc}</p>
            {/* In-place theme preview */}
            <div className="flex flex-col gap-2 rounded-[var(--tvy-radius-md)] border border-line-subtle bg-workspace p-3">
              <div className="flex gap-2">
                <span className="rounded-[var(--tvy-radius-sm)] bg-action px-3 py-1.5 text-[12px] font-semibold text-on-accent">Primary action</span>
                <span className="rounded-[var(--tvy-radius-sm)] border border-line px-3 py-1.5 text-[12px] text-ink-2">Secondary</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <TvBadge tone="success" dot>verified</TvBadge>
                <TvBadge tone="warning" dot>pending</TvBadge>
                <TvBadge tone="danger" dot>critical</TvBadge>
                <TvBadge tone="info">info</TvBadge>
              </div>
              <div className="tvy-mono-s rounded-[var(--tvy-radius-sm)] bg-[var(--tvy-color-surface-sunken)] p-2 text-ink-2">
                TAV-2026-0412 · case ref in IBM Plex Mono
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {["surface-canvas", "surface-panel", "surface-elevated", "surface-sunken"].map((s) => (
                <div key={s} className="flex flex-col items-center gap-1">
                  <div className="h-9 w-9 rounded-[var(--tvy-radius-sm)] border border-line-subtle" style={{ background: `var(--tvy-color-${s})` }} />
                  <span className="tvy-micro text-ink-3">{s.split("-")[1]}</span>
                </div>
              ))}
            </div>
            <p className="tvy-micro text-ink-3">{meta[t].usage}</p>
          </div>
        ))}
      </div>

      <TvCard elevation="low" className="flex flex-col gap-3">
        <h3 className="tvy-h4">Theme switching contract</h3>
        <ul className="flex flex-col gap-2 text-[13px] text-ink-2">
          <li>· First-paint initialization before hydration — no incorrect-theme flash on navigation (inline script in the document head).</li>
          <li>· Persistent user selection; system preference detection for reduced motion.</li>
          <li>· Cross-route consistency via CSS semantic tokens — components never duplicate theme logic.</li>
          <li>· Every component is verified in all three themes, mobile layouts and reduced motion.</li>
        </ul>
      </TvCard>
    </ViewFrame>
  );
}

/* =================================== COLORS ================================== */

function relLum(hex: string): number {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
  const f = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function ratio(a: string, b: string): number {
  const l1 = relLum(a), l2 = relLum(b);
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

const COLOR_GROUPS = ["color.surface", "color.text", "color.border", "color.action", "color.status", "color.signal", "color.chart", "color.map"];

export function ColorsView() {
  const { theme, setTheme } = useTavyraPrefs();
  const [copied, setCopied] = useState<string | null>(null);
  const vars = THEMES[theme];
  const keyFor = (role: string) => role.split(".").join("-").toLowerCase();
  const get = (role: string) => vars[keyFor(role)] ?? "";

  const keyPairs = [
    ["color.text.primary", "color.surface.panel", 4.5],
    ["color.text.muted", "color.surface.panel", 4.5],
    ["color.text.onAccent", "color.action.primary", 4.5],
    ["color.status.successFg", "color.surface.panel", 4.5],
    ["color.status.dangerFg", "color.surface.panel", 4.5],
    ["color.chart.series1", "color.surface.canvas", 3],
  ] as const;

  const byGroup = new Map<string, Array<[string, string]>>();
  for (const [key, value] of Object.entries(vars)) {
    if (!key.startsWith("color-")) continue;
    const group = key.split("-")[1] ?? "other";
    const list = byGroup.get(group) ?? [];
    list.push([key, value]);
    byGroup.set(group, list);
  }

  const copyToken = (key: string) => {
    const text = `var(--tvy-${key})`;
    void navigator.clipboard?.writeText(text).then(() => setCopied(key)).catch(() => undefined);
  };

  return (
    <ViewFrame>
      <SectionHeading eyebrow="SEMANTIC TOKENS · LIVE" title="Colors">
        Roles describe meaning — never component names. Inspect every resolved colour token for the active theme
        and verify live contrast ratios against the same values components consume.
      </SectionHeading>

      <TvCard elevation="low" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="tvy-h4">Token inspector — {theme.toUpperCase()}</h3>
          <TvSegmented
            label="Inspect theme"
            value={theme}
            onChange={(t) => setTheme(t as TavyraThemeName)}
            options={THEME_NAMES.map((n) => ({ value: n, label: n.toUpperCase() }))}
          />
        </div>
        <p className="tvy-body-s text-ink-3">Click any token to copy its CSS custom-property reference.</p>
        <div className="flex flex-col gap-5">
          {[...byGroup.entries()].map(([group, entries]) => (
            <section key={group} aria-label={`${group} tokens`} className="flex flex-col gap-2">
              <h4 className="tvy-label text-ink-2">{group}</h4>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
                {entries.map(([key, value]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => copyToken(key)}
                    className="flex items-center gap-2.5 rounded-[var(--tvy-radius-md)] border border-line-subtle px-2.5 py-2 text-left transition-colors hover:bg-[var(--tvy-color-action-ghost)] focus-visible:outline-2 focus-visible:outline-[var(--tvy-color-focus-ring)]"
                  >
                    <span aria-hidden className="h-6 w-6 shrink-0 rounded-[var(--tvy-radius-xs)] border border-line-subtle" style={{ background: `var(--tvy-${key})` }} />
                    <span className="min-w-0 flex-1">
                      <span className="tvy-mono-s block truncate text-ink-2">--tvy-{key}</span>
                      <span className="tvy-micro block truncate text-ink-3">{value}{copied === key ? " · copied" : ""}</span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </TvCard>

      <TvCard elevation="low" className="flex flex-col gap-3">
        <h3 className="tvy-h4">Live contrast verification — {theme.toUpperCase()}</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]" aria-label="Live contrast verification">
            <thead>
              <tr className="border-b border-line-subtle">
                <th scope="col" className="tvy-label py-2 text-ink-3">Foreground role</th>
                <th scope="col" className="tvy-label py-2 text-ink-3">Background role</th>
                <th scope="col" className="tvy-label py-2 text-ink-3">Ratio</th>
                <th scope="col" className="tvy-label py-2 text-ink-3">Required</th>
                <th scope="col" className="tvy-label py-2 text-ink-3">Result</th>
              </tr>
            </thead>
            <tbody>
              {keyPairs.map(([fgRole, bgRole, minimum]) => {
                const fg = get(fgRole);
                const bg = get(bgRole);
                const value = ratio(fg, bg);
                const ok = Number.isFinite(value) && value >= minimum;
                return (
                  <tr key={`${fgRole}-${bgRole}`} className="border-b border-line-subtle last:border-0">
                    <td className="tvy-mono-s py-2 pr-3 text-ink-2">{fgRole}</td>
                    <td className="tvy-mono-s py-2 pr-3 text-ink-2">{bgRole}</td>
                    <td className="tvy-num py-2 pr-3 text-ink">{value.toFixed(2)}</td>
                    <td className="tvy-num py-2 pr-3 text-ink-3">{minimum}:1</td>
                    <td className="py-2"><TvBadge tone={ok ? "success" : "danger"}>{ok ? "PASS" : "FAIL"}</TvBadge></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </TvCard>
    </ViewFrame>
  );
}

/* ================================= TYPOGRAPHY ================================ */

export function TypographyView() {
  return (
    <ViewFrame>
      <SectionHeading eyebrow="SORA · INTER · IBM PLEX MONO" title="Typography">
        A typographic identity, not system defaults. Sora carries display and editorial voice, Inter
        carries the interface, IBM Plex Mono carries everything technical: case IDs, coordinates,
        transaction identifiers, logs and timestamps. All three families are open-licensed (SIL OFL)
        and self-hosted via next/font — properly licensed files, no runtime CDN.
      </SectionHeading>

      <section className="flex flex-col gap-6">
        {[
          { cls: "tvy-display-xl", name: "Display XL", spec: "64px · Sora 600 · -0.02em", sample: "Communities speak." },
          { cls: "tvy-display-l", name: "Display L", spec: "52px · Sora 600", sample: "Intelligence in motion" },
          { cls: "tvy-h1", name: "H1", spec: "40px · Sora 600", sample: "From signal to verified resolution" },
          { cls: "tvy-h2", name: "H2", spec: "32px · Sora 600", sample: "Section heading" },
          { cls: "tvy-h3", name: "H3", spec: "26px · Sora 600", sample: "Card and panel headings" },
          { cls: "tvy-h4", name: "H4", spec: "21px · Sora 600", sample: "Component titles" },
          { cls: "tvy-body-l", name: "Body L", spec: "18px · Inter 400 · 1.55", sample: "Important descriptions carry a generous measure." },
          { cls: "tvy-body-m", name: "Body M", spec: "15px · Inter 400", sample: "Main interface body. Readable on desktop, tablet and mobile." },
          { cls: "tvy-body-s", name: "Body S", spec: "13px · Inter 400", sample: "Secondary content and dense supporting text." },
          { cls: "tvy-label", name: "Label", spec: "12px · 600 · 0.06em caps", sample: "INTERFACE LABEL" },
          { cls: "tvy-micro", name: "Micro", spec: "10px · 500 · 0.09em caps", sample: "METADATA AND SYSTEM LABELS" },
        ].map((t) => (
          <div key={t.name} className="grid grid-cols-1 items-baseline gap-2 border-b border-line-subtle pb-4 md:grid-cols-[180px_1fr]">
            <div>
              <p className="tvy-mono-s text-ink-2">{t.name}</p>
              <p className="tvy-micro text-ink-3">{t.spec}</p>
            </div>
            <p className={cx(t.cls, "text-ink")}>{t.sample}</p>
          </div>
        ))}
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Numeric typography — tabular by contract</h3>
          <div className="tvy-mono-s flex flex-col gap-1 rounded-[var(--tvy-radius-md)] bg-[var(--tvy-color-surface-sunken)] p-3 text-ink-2">
            <span>CASE&nbsp;&nbsp;TAV-2026-0412&nbsp;&nbsp;Δ&nbsp;&nbsp;+18%</span>
            <span>GEO&nbsp;&nbsp;&nbsp;32.6247N 44.1122E&nbsp;&nbsp;±4m</span>
            <span>TXN&nbsp;&nbsp;&nbsp;&nbsp;0x7c419b2e…9f3</span>
            <span>SIG&nbsp;&nbsp;&nbsp;&nbsp;2026-11-25T12:41:22Z</span>
          </div>
          <p className="tvy-body-s text-ink-3">IBM Plex Mono + <code className="tvy-mono-s">font-variant-numeric: tabular-nums</code> for operational data — columns never jitter.</p>
        </TvCard>
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Measure, wrapping & truncation</h3>
          <ul className="flex flex-col gap-2 text-[13px] text-ink-2">
            <li>· Reading measure capped at 72ch (<code className="tvy-mono-s">.tvy-measure</code>).</li>
            <li>· Truncation only where the full text is available via tooltip, title or the record itself.</li>
            <li>· Line height: 1.05 display → 1.55 body → 1.45 dense data.</li>
            <li>· Dynamic browser text scaling supported; micro typography never carries critical information.</li>
            <li>· Fluid display sizes via clamp on viewports ≥ 1728px.</li>
          </ul>
        </TvCard>
      </section>
    </ViewFrame>
  );
}
