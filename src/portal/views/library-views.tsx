"use client";
/**
 * TAVYRA design-system portal — library views:
 * Icons · Glyphs · Motion · 3D Living Relay
 */
import { useMemo, useState, type CSSProperties } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ICON_CATEGORIES, ICONS, ICON_SIZES, TavyraIcon } from "@tavyra/icons";
import { GLYPHS, RelayGlyph, AGENT_GLYPHS } from "@tavyra/glyphs";
import brandUsage from "@tavyra/brand/usage.json";
import {
  SectionHeading, TvCard, TvButton, TvBadge, TvSegmented, TokenChip, TvSwitch, TvIconButton, cx,
} from "@tavyra/components/primitives";
import { useTavyraPrefs } from "@tavyra/theme";
import { useMotion, EASING, DURATION } from "@tavyra/motion";
import { ViewFrame } from "@tavyra/layouts/ViewFrame";

/* =================================== ICONS =================================== */

export function IconsView() {
  const [cat, setCat] = useState<string>("all");
  const [size, setSize] = useState<number>(24);
  const icons = useMemo(
    () => Object.values(ICONS).filter((i) => cat === "all" || i.category === cat),
    [cat]
  );
  return (
    <ViewFrame>
      <SectionHeading eyebrow="ORIGINAL SVG ICON SYSTEM" title={`Icons — ${Object.keys(ICONS).length} hand-authored marks`}>
        Drawn on the 24-grid with a 1.75px core stroke, round caps, geometric construction, pixel-snapped
        half-units and optical corrections. currentColor only — colour is a token decision. Categories mirror
        the product ontology. No emoji, no third-party icon paths, no mixed stroke families.
      </SectionHeading>

      <div className="flex flex-wrap items-center gap-3">
        <TvSegmented
          label="Icon category"
          value={cat}
          onChange={setCat}
          options={[{ value: "all", label: "All" }, ...ICON_CATEGORIES.map((c) => ({ value: c, label: c.slice(0, 1).toUpperCase() + c.slice(1) }))]}
        />
        <TvSegmented
          label="Icon size"
          value={String(size)}
          onChange={(v) => setSize(Number(v))}
          options={ICON_SIZES.map((s) => ({ value: String(s), label: `${s}` }))}
        />
      </div>

      <TvCard elevation="low">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-1.5">
          {icons.map((icon) => (
            <button
              key={icon.id}
              className="group flex flex-col items-center gap-2 rounded-[var(--tvy-radius-md)] p-3 text-center transition-colors hover:bg-[var(--tvy-color-action-ghost)] focus-visible:outline-2 focus-visible:outline-[var(--tvy-color-focus-ring)]"
              onClick={() => navigator.clipboard?.writeText(`<TavyraIcon name="${icon.id}" />`).catch(() => undefined)}
              title={`Copy <TavyraIcon name="${icon.id}" />`}
            >
              <span className="flex h-10 items-center text-ink-2 group-hover:text-ink">
                <TavyraIcon name={icon.id} size={size} />
              </span>
              <span className="tvy-mono-s truncate text-[10px] text-ink-3">{icon.id}</span>
              <span className="tvy-micro text-ink-3">{icon.category}</span>
            </button>
          ))}
        </div>
      </TvCard>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Size matrix — one master grid, optical compensation</h3>
          <div className="flex items-end gap-6 rounded-[var(--tvy-radius-md)] bg-[var(--tvy-color-surface-sunken)] p-5">
            {ICON_SIZES.map((s) => (
              <div key={s} className="flex flex-col items-center gap-2 text-accent-text">
                <TavyraIcon name="nav-compass" size={s} />
                <span className="tvy-micro text-ink-3">{s}px</span>
              </div>
            ))}
          </div>
          <p className="tvy-body-s text-ink-3">≤16px thickens to a 2px stroke. 14/18/28px auxiliary steps exist for dense operational rows.</p>
        </TvCard>
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Accessibility contract</h3>
          <ul className="flex flex-col gap-2 text-[13px] text-ink-2">
            <li>· Decorative by default (<code className="tvy-mono-s">aria-hidden</code>); semantic label via <code className="tvy-mono-s">label</code> prop when the icon is the only content.</li>
            <li>· Interactive glyphs always pair with hover, focus, active and disabled states.</li>
            <li>· Critical actions never rely on the icon alone — text labels or tooltips accompany them.</li>
            <li>· Every icon is tested at 400% browser zoom and in all three themes.</li>
          </ul>
          <div className="flex items-center gap-3">
            <TvIconButton icon="nav-compass" label="Compass — navigate to map" />
            <TvIconButton icon="note-bell" label="Notifications" />
            <TvIconButton icon="sec-lock" label="Security settings" />
            <span className="tvy-micro text-ink-3">icon buttons: named targets ≥44px touch</span>
          </div>
        </TvCard>
      </section>
    </ViewFrame>
  );
}

/* =================================== GLYPHS =================================== */

export function GlyphsView() {
  const core = GLYPHS.filter((g) => g.family === "core");
  const agents = GLYPHS.filter((g) => g.family === "agent");
  return (
    <ViewFrame>
      <SectionHeading eyebrow="PROPRIETARY SYMBOL FAMILY" title={`Relay Glyphs — ${GLYPHS.length} constructed marks`}>
        Original geometric constructions on the 48-grid: structural radii 6/12/18/21, node diameters
        3/5/7, 2.5 structural stroke, 15° angular snap. Each mark works as a static symbol, an animated
        indicator, a small interface dot and a large display graphic — and defines the 3D geometry references.
      </SectionHeading>

      <section className="flex flex-col gap-4">
        <h3 className="tvy-h4">Core family</h3>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
          {core.map((g) => (
            <TvCard key={g.id} elevation="low" padding="p-4" className="flex flex-col gap-2.5">
              <div className="flex items-center gap-3">
                <span className="tvy-mat-carto flex h-16 w-16 items-center justify-center rounded-[var(--tvy-radius-md)] text-accent-text">
                  <RelayGlyph glyph={g.id} size={40} animated />
                </span>
                <div className="min-w-0">
                  <h4 className="text-[14px] font-semibold text-ink">{g.label}</h4>
                  <TokenChip name={g.id} />
                </div>
              </div>
              <p className="tvy-body-s text-ink-2">{g.meaning}</p>
              <p className="tvy-mono-s text-ink-3">{g.construction}</p>
            </TvCard>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h3 className="tvy-h4">Agent identity family — SERA · ORIN · VERA · JURIS · ATLAS · STEWARD · VECTRA</h3>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
          {agents.map((g) => (
            <TvCard key={g.id} elevation="low" padding="p-4" className="flex flex-col items-center gap-2.5 text-center">
              <RelayGlyph glyph={g.id} size={56} animated className="text-accent-text" />
              <div>
                <h4 className="text-[14px] font-semibold text-ink">{g.label}</h4>
                <p className="tvy-micro mt-0.5 text-ink-3">{g.meaning}</p>
              </div>
            </TvCard>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">The TAVYRA emblem — construction grid</h3>
          <div className="tvy-mat-carto flex items-center justify-center rounded-[var(--tvy-radius-lg)] p-6">
            <EmblemWithGrid />
          </div>
          <p className="tvy-body-s text-ink-3">
            128-unit grid. Outer path r=44 (w8) continuous across the top with the open gate at the bottom;
            middle ring r=32 (w7) with north/south gates; inner ring r=20 (w9) receives the relay stem;
            core node d=19 with punched centre; signal node d=11 at 96° outside the gate.
          </p>
        </TvCard>
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Usage rules</h3>
          <ul className="flex flex-col gap-2 text-[13px] text-ink-2">
            <li>· Primary lockup: <code className="tvy-mono-s">{brandUsage.primaryLockup}</code> · secondary: <code className="tvy-mono-s">{brandUsage.secondaryLockup}</code> · wordmark: <code className="tvy-mono-s">{brandUsage.wordmark}</code>.</li>
            <li>· Clear space: {brandUsage.clearSpace}.</li>
            <li>· Minimum sizes: symbol {brandUsage.minimumSizes.symbolPx}px, horizontal lockup {brandUsage.minimumSizes.horizontalLockupWidthPx}px width, stacked {brandUsage.minimumSizes.stackedLockupWidthPx}px.</li>
            <li>· Mono variants inherit currentColor ({brandUsage.monochrome.join(", ")}); duotone variants are fixed-token pairs.</li>
            <li>· The emblem is never replaced by raster exports — SVG source is canonical.</li>
            <li>· Licence: TAVYRA original artwork — authored geometry, all rights reserved.</li>
          </ul>
          <div className="flex flex-wrap gap-4 rounded-[var(--tvy-radius-md)] bg-[var(--tvy-color-surface-sunken)] p-4">
            <div className="flex flex-col items-center gap-1">
              <EmblemMarkDemo size={28} />
              <span className="tvy-micro text-ink-3">min 20px</span>
            </div>
            <div className="flex flex-col items-center justify-center gap-1 px-6">
              <div className="flex items-center gap-2" style={{ padding: 14, margin: -14 }}>
                <EmblemMarkDemo size={24} />
                <span className="font-display text-[15px] font-semibold tracking-[0.08em] text-ink">TAVYRA</span>
              </div>
              <span className="tvy-micro text-ink-3">clear space 0.5× (shown)</span>
            </div>
          </div>
          <div>
            <h4 className="tvy-label text-ink-2">INCORRECT USE — NEVER</h4>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
              {[
                { label: "rotation", style: { transform: "rotate(18deg)" } as CSSProperties },
                { label: "stretching", style: { transform: "scaleX(1.35)" } as CSSProperties },
                { label: "non-token recolouring", style: undefined, cls: "text-crit" },
                { label: "outlines", style: undefined, cls: "rounded-full border-2 border-crit p-1" },
                { label: "drop shadows", style: undefined, cls: "tvy-shadow-high rounded-full" },
              ].map((m) => (
                <div key={m.label} className="flex flex-col items-center gap-2 rounded-[var(--tvy-radius-md)] border border-crit/40 bg-crit-bg p-3 text-center">
                  <span aria-hidden className={cx("inline-flex text-ink-2", m.cls)} style={m.style}>
                    <EmblemMarkDemo size={30} />
                  </span>
                  <TvBadge tone="danger">✗ {m.label}</TvBadge>
                </div>
              ))}
            </div>
            <p className="tvy-micro mt-2 text-ink-3">Full rule list: {brandUsage.incorrectUse.join(" · ")}.</p>
          </div>
        </TvCard>
      </section>
    </ViewFrame>
  );
}

function EmblemMarkDemo({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 128 128" width={size} height={size} aria-hidden>
      <g fill="none" stroke="currentColor" strokeLinecap="round">
        <path d="M 50.40 105.85 A 44 44 0 1 1 77.60 105.85" strokeWidth={8} />
        <path d="M 64 28 L 64 44.5" strokeWidth={8} style={{ color: "var(--tvy-color-brand-accent)" }} />
        <path d="M 64 54.5 a 9.5 9.5 0 1 0 0.001 0 Z" fill="var(--tvy-color-brand-accent)" strokeWidth={0} />
      </g>
      <circle cx="58.67" cy="114.72" r="5.5" fill="var(--tvy-color-signal-incoming)" />
    </svg>
  );
}

function EmblemWithGrid() {
  return (
    <svg viewBox="0 0 128 128" width={200} height={200} aria-hidden>
      {Array.from({ length: 7 }).map((_, i) => (
        <g key={i}>
          <line x1="16" y1={16 + i * 16} x2="112" y2={16 + i * 16} stroke="var(--tvy-color-signal-ai)" strokeOpacity="0.14" strokeWidth="1" />
          <line x1={16 + i * 16} y1="16" x2={16 + i * 16} y2="112" stroke="var(--tvy-color-signal-ai)" strokeOpacity="0.14" strokeWidth="1" />
        </g>
      ))}
      {[44, 32, 20].map((r) => (
        <circle key={r} cx="64" cy="64" r={r} fill="none" stroke="var(--tvy-color-signal-ai)" strokeOpacity="0.4" strokeWidth="1" strokeDasharray="3 3" />
      ))}
      <g fill="none" strokeLinecap="round">
        <path d="M 50.40 105.85 A 44 44 0 1 1 77.60 105.85" stroke="var(--tvy-color-text-primary)" strokeWidth={8} />
        <path d="M 69.56 32.49 A 32 32 0 0 1 69.56 95.51 M 58.44 95.51 A 32 32 0 0 1 58.44 32.49" stroke="var(--tvy-color-text-primary)" strokeWidth={7} opacity="0.75" />
        <path d="M 70.84 45.21 A 20 20 0 0 1 70.84 82.79 M 57.16 82.79 A 20 20 0 0 1 57.16 45.21" stroke="var(--tvy-color-text-primary)" strokeWidth={9} opacity="0.55" />
        <path d="M 64 28 L 64 44.5" stroke="var(--tvy-color-brand-accent)" strokeWidth={8} />
        <path d="M 64 54.5 a 9.5 9.5 0 1 0 0.001 0 Z M 64 60.5 a 3.5 3.5 0 1 1 -0.001 0 Z" fill="var(--tvy-color-brand-accent)" fillRule="evenodd" strokeWidth={0} />
      </g>
      <circle cx="58.67" cy="114.72" r="5.5" fill="var(--tvy-color-signal-incoming)" />
      <circle cx="58.67" cy="114.72" r="9" fill="none" stroke="var(--tvy-color-signal-incoming)" strokeWidth="1" strokeDasharray="2 2" />
    </svg>
  );
}

/* =================================== MOTION =================================== */

const EASE_INFO: Array<{ id: keyof typeof EASING; label: string; use: string }> = [
  { id: "standard", label: "Standard", use: "Default state change" },
  { id: "enter", label: "Enter", use: "Elements entering the screen" },
  { id: "exit", label: "Exit", use: "Elements leaving the screen" },
  { id: "emphasized", label: "Emphasized", use: "Attention-bearing transitions" },
  { id: "settle", label: "Settle", use: "Spring-like arrival, no overshoot noise" },
  { id: "data", label: "Data", use: "Charts and numeric movement" },
  { id: "camera", label: "Camera", use: "3D camera movement" },
];

function EasingCurve({ points, label }: { points: readonly number[]; label: string }) {
  // cubic-bezier( x1,y1,x2,y2 ) mapped into an SVG preview
  const [x1, y1, x2, y2] = points;
  const d = `M 0 40 C ${x1 * 40} ${40 - y1 * 40} ${x2 * 40} ${40 - y2 * 40} 40 0`;
  return (
    <div className="flex items-center gap-3">
      <svg viewBox="-6 -6 52 52" width="52" height="52" aria-hidden>
        <rect x="-6" y="-6" width="52" height="52" rx="6" fill="var(--tvy-color-surface-sunken)" />
        <path d={d} fill="none" stroke="var(--tvy-color-brand-accent)" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="0" y1="40" x2="40" y2="0" stroke="var(--tvy-color-border-subtle)" strokeWidth="1" strokeDasharray="2 2" />
      </svg>
      <div>
        <p className="text-[13px] font-medium text-ink">{label}</p>
        <p className="tvy-mono-s text-ink-3">cubic-bezier({points.join(", ")})</p>
      </div>
    </div>
  );
}

export function MotionView() {
  const { motionEnabled, motion: motionPref, setMotion, systemReducedMotion } = useTavyraPrefs();
  const { patterns, enabled } = useMotion();
  const [demoKey, setDemoKey] = useState(0);
  const [counter, setCounter] = useState(0);
  return (
    <ViewFrame>
      <SectionHeading eyebrow="MOTION ENGINE" title="Motion explains relationships">
        Durations and curves are centralized tokens — never random values. Every animation has a purpose:
        provenance, direction, activity, state change, completion, or required human intervention.
        The engine respects <code className="tvy-mono-s">prefers-reduced-motion</code> and a user-controlled setting.
      </SectionHeading>

      <div className="flex flex-wrap items-center gap-4 rounded-[var(--tvy-radius-lg)] border border-line bg-panel p-4">
        <TvSwitch checked={motionPref === "on"} onCheckedChange={(v) => setMotion(v ? "on" : "off")} label="Interface motion" />
        <div>
          <p className="text-[13px] font-medium text-ink">Interface motion {motionPref === "on" ? "enabled" : "reduced"}</p>
          <p className="tvy-micro text-ink-3">
            {systemReducedMotion ? "OS preference: reduced motion detected." : "OS preference: no reduced-motion request."}
          </p>
        </div>
        <TvBadge tone={motionEnabled ? "success" : "pending"} dot>{motionEnabled ? "motion on" : "motion off"}</TvBadge>
      </div>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Duration tokens</h3>
          <div className="flex flex-col gap-2">
            {Object.entries(DURATION).map(([k, v]) => (
              <div key={k} className="flex items-center gap-3">
                <span className="tvy-mono-s w-20 text-ink-2">{k}</span>
                <div className="h-2.5 rounded-full bg-accent transition-all duration-500" style={{ width: `${(v / 0.56) * 100}%` }} />
                <span className="tvy-num text-[11px] text-ink-3">{Math.round(v * 1000)}ms</span>
              </div>
            ))}
          </div>
        </TvCard>
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Easing curves</h3>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {EASE_INFO.map((e) => <EasingCurve key={e.id} points={EASING[e.id]} label={e.label} />)}
          </div>
        </TvCard>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">List arrival — staged enter</h3>
          <TvButton variant="secondary" size="sm" icon="int-sync" onClick={() => setDemoKey((k) => k + 1)}>Replay</TvButton>
          <div className="flex flex-col gap-1.5">
            <AnimatePresence mode="popLayout">
              {[0, 1, 2, 3].map((i) => (
                <motion.div
                  key={`${demoKey}-${i}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: EASING.enter, delay: Math.min(i * 0.04, 0.3) }}
                  className="flex items-center gap-2 rounded-[var(--tvy-radius-sm)] border border-line-subtle bg-[var(--tvy-color-surface-workspace)] px-3 py-2"
                >
                  <TavyraIcon name="nav-pin" size={13} className="text-signal-incoming" />
                  <span className="text-[12px] text-ink-2">Signal {i + 1} entered the relay</span>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </TvCard>

        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Counter update — data curve</h3>
          <TvButton variant="secondary" size="sm" icon="ana-trend" onClick={() => setCounter((c) => c + Math.ceil(Math.random() * 20))}>
            Simulate new records
          </TvButton>
          <motion.p key={counter} initial={{ opacity: 0.3, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.36, ease: EASING.data }} className="font-display text-[34px] font-semibold text-ink">
            <span className="tvy-num">{counter}</span>
          </motion.p>
          <p className="tvy-body-s text-ink-3">Numbers resolve with the data curve — never spin, never bounce.</p>
        </TvCard>

        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Press + hover — micro feedback</h3>
          <motion.button
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.97 }}
            transition={patterns.buttonPress(enabled)}
            className="rounded-[var(--tvy-radius-lg)] border border-line bg-panel px-4 py-5 text-left"
          >
            <p className="text-[14px] font-semibold text-ink">Interactive surface</p>
            <p className="tvy-body-s text-ink-3">120ms lift, 80ms press — standard easing.</p>
          </motion.button>
        </TvCard>
      </section>

      <TvCard elevation="low" className="flex flex-col gap-3">
        <h3 className="tvy-h4">Pattern catalogue — sanctioned purposes</h3>
        <div className="grid grid-cols-1 gap-x-8 gap-y-2 text-[13px] md:grid-cols-2">
          {[
            ["Micro", "Button press · hover · toggle · focus · tooltip"],
            ["Component", "Accordion · drawer · modal · menu · tabs · toast · command palette"],
            ["Navigation", "Route transitions · workspace changes · contextual panels"],
            ["Data", "Counter updates · graph updates · progress · live events"],
            ["Agent", "Activation · reasoning stages · tool execution · approval · completion · failure"],
             ["3D", "Globe rotation · node focus · camera · network expansion · topographic transitions"],
            ["3D presets", "globeRotation · nodeFocus · cameraMove · networkExpand · topographicShift (exported from patterns / RELAY_MOTION)"],
            ["Reduced motion", "Static scenes · short functional transitions only · full information preserved"],
          ].map(([k, v]) => (
            <div key={k} className="flex gap-3 border-b border-line-subtle py-1.5">
              <span className="tvy-micro w-28 shrink-0 pt-0.5 text-ink-3">{k}</span>
              <span className="text-ink-2">{v}</span>
            </div>
          ))}
        </div>
      </TvCard>
    </ViewFrame>
  );
}
