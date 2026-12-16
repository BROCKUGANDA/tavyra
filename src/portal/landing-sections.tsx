"use client";
/**
 * TAVYRA flagship landing — page sections.
 * Capabilities · Living Relay showcase · Provenance rail · Design-system band ·
 * Governance band · Production footer.
 *
 * Rules honoured here: every visual value resolves through generated tokens or
 * token-derived utilities; every icon is the original hand-authored set; motion
 * respects the user preference; the 3D scene is a client-only island and is
 * never required for essential operations.
 */
import { useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { TavyraIcon, ICON_COUNT } from "@tavyra/icons";
import { GLYPHS } from "@tavyra/glyphs";
import { TvBadge, TvButton, TvCard, SectionHeading, cx } from "@tavyra/components/primitives";
import { useTavyraPrefs, THEME_LABELS } from "@tavyra/theme";
import { RouteSkeleton } from "@tavyra/patterns/loading";
import { useToast } from "@tavyra/components/overlays";
import { EmblemMark, Wordmark } from "@tavyra/components/navigation";
import { DEMO_DATA_LABEL, DEMO_TIERS } from "@/lib/demo-data";
import { useSession, type TavyraAccount } from "@/lib/rbac";
import type { TavyraThemeName } from "@tavyra/generated/tokens";

/** Client-only relay island — Three.js stays out of the landing bundle. */
const LandingRelay = dynamic(
  () => import("./views/relay-island").then((m) => ({ default: m.LandingRelay })),
  { ssr: false, loading: () => <RouteSkeleton variant="detail" /> }
);

const REVEAL = (motionOn: boolean) => ({
  initial: motionOn ? { opacity: 0, y: 16 } : { opacity: 1, y: 0 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-80px" },
  transition: motionOn ? { duration: 0.5, ease: [0, 0, 0.2, 1] as const } : { duration: 0 },
});

/* ================================ CAPABILITIES ================================ */

const CAPABILITIES = [
  {
    icon: "evidence-scan", title: "Governed signal intake", view: "intake",
    body: "Text reports enter a validated, session-owned registry with Unicode normalization, contact redaction, urgency classification and duplicate checks.",
  },
  {
    icon: "agent-core", title: "Deterministic agent triage", view: "fleet",
    body: "A deterministic intake agent runs four real tools: receive, normalize/privacy-check, classify and duplicate-search. Each output is persisted as a chained event.",
  },
  {
    icon: "chain-merkle", title: "Hash-chained audit trail", view: "proof",
    body: "Every live case event stores its SHA-256 hash and previous hash. The verification endpoint recomputes the chain and identifies the first broken sequence.",
  },
  {
    icon: "geo-globe", title: "Geospatial command", view: "relay3d",
    body: "The Living Relay is an interactive Three.js concept visualization of the loaded synthetic dataset. It is not presented as live operational telemetry.",
  },
  {
    icon: "juris-scale", title: "Jurisdictional governance", view: "governance",
    body: "Role grants are enforced in the API for live cases. The jurisdictional policy registry is a clearly-labelled concept demonstration.",
  },
  {
    icon: "ops-handoff", title: "Resolution and handoff", view: "cases",
    body: "Operators can propose, approve, execute a simulated work order and verify a resolution. Every transition persists; the simulation never calls an external system.",
  },
];

export function CapabilitiesBand({ motionOn, onNavigate }: { motionOn: boolean; onNavigate: (v: string) => void }) {
  return (
    <motion.section {...REVEAL(motionOn)} id="platform" aria-labelledby="tvy-capabilities" className="flex flex-col gap-6 scroll-mt-24">
      <SectionHeading id="tvy-capabilities" eyebrow="THE PLATFORM" title="Six surfaces, one working lifecycle">
        The live vertical slice is real: account → private submission → deterministic triage → operator proposal →
        human approval → simulated execution receipt → verified resolution. The wider relay, proof and governance
        surfaces are labelled concept demonstrations.
      </SectionHeading>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {CAPABILITIES.map((c, i) => (
          <TvCard key={c.title} as="article" elevation="low" padding="p-5" className="group flex flex-col gap-3 transition-colors hover:border-line">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-[var(--tvy-radius-lg)] border border-line bg-[var(--tvy-color-surface-workspace)] text-accent-text transition-colors group-hover:border-[color-mix(in_srgb,var(--tvy-color-brand-accent)_35%,transparent)]">
                <TavyraIcon name={c.icon} size={20} />
              </span>
              <span className="tvy-mono-s text-[10px] text-ink-3">{String(i + 1).padStart(2, "0")}</span>
            </div>
            <h3 className="tvy-h4 text-ink">{c.title}</h3>
            <p className="tvy-body-s leading-[1.6] text-ink-2">{c.body}</p>
            <div className="mt-auto">
              <TvButton variant="ghost" size="sm" iconEnd="nav-route" onClick={() => onNavigate(c.view)}>
                Open the surface
              </TvButton>
            </div>
          </TvCard>
        ))}
      </div>
    </motion.section>
  );
}

/* ============================== LIVING RELAY SHOWCASE ============================== */

export function RelayShowcase({ motionOn, onNavigate }: { motionOn: boolean; onNavigate: (v: string) => void }) {
  return (
    <motion.section {...REVEAL(motionOn)} id="relay" aria-labelledby="tvy-relay" className="flex flex-col gap-6 scroll-mt-24">
      <SectionHeading id="tvy-relay" eyebrow="SIGNATURE ENGINE" title="The Living Relay — data you can see, never decoration">
        A proprietary Three.js scene: procedural topographic globe (custom GLSL), instanced data nodes and
        flow-shader connection pathways. What you see is the loaded dataset — when the data stops, the scene stops.
      </SectionHeading>
      <TvCard elevation="medium" padding="p-5 md:p-6" className="tvy-mat-atmos">
        <LandingRelay onOpenEngine={() => onNavigate("relay3d")} />
      </TvCard>
    </motion.section>
  );
}

/* =============================== PROVENANCE RAIL =============================== */

const STAGES = [
  { icon: "evidence-scan", name: "Ingest", color: "var(--tvy-color-signal-incoming)", body: "A signed-in member submits a validated text report." },
  { icon: "agent-graph", name: "Normalize", color: "var(--tvy-color-signal-correlated)", body: "The agent normalizes text and redacts contact details when privacy is enabled." },
  { icon: "evidence-fingerprint", name: "Classify", color: "var(--tvy-color-signal-verified)", body: "Rule-based urgency scoring assigns a transparent priority and risk score." },
  { icon: "chain-block", name: "Review", color: "var(--tvy-color-signal-action)", body: "An operator proposes a response; approval and rejection are persisted." },
  { icon: "ops-task-checks", name: "Resolve", color: "var(--tvy-color-signal-resolved)", body: "A simulation adapter returns a durable receipt before resolution verification." },
];

export function ProvenanceBand({ motionOn }: { motionOn: boolean }) {
  return (
    <motion.section {...REVEAL(motionOn)} id="provenance" aria-labelledby="tvy-provenance" className="flex flex-col gap-6 scroll-mt-24">
      <SectionHeading id="tvy-provenance" eyebrow="CHAIN OF CUSTODY" title="Every live transition carries its own hash">
        The API validates each lifecycle transition and appends a SHA-256-chained event. Verification recomputes
        the full sequence, so a changed or reordered event is detectable.
      </SectionHeading>
      <TvCard elevation="low" padding="p-5 md:p-7" className="tvy-mat-ceramic">
        <ol className="relative grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-5" aria-label="Signal provenance stages">
          {/* connecting rail (decorative; stages are the accessible list) */}
          <div aria-hidden className="pointer-events-none absolute inset-x-6 top-[44px] hidden lg:block">
            <svg viewBox="0 0 1000 24" className="h-6 w-full" preserveAspectRatio="none">
              <line x1="0" y1="12" x2="1000" y2="12" stroke="var(--tvy-color-border-default)" strokeWidth="1.5" strokeDasharray="5 7" />
            </svg>
          </div>
          {STAGES.map((s, i) => (
            <li key={s.name} className="relative flex flex-col items-start gap-2.5 lg:items-center lg:text-center">
              <span
                className="relative z-[1] flex h-11 w-11 items-center justify-center rounded-full border bg-panel"
                style={{ borderColor: `color-mix(in srgb, ${s.color} 45%, transparent)`, color: s.color }}
              >
                <TavyraIcon name={s.icon} size={20} />
                {i < STAGES.length - 1 && (
                  <span aria-hidden className="absolute -right-[13px] top-1/2 hidden -translate-y-1/2 lg:block">
                    <svg viewBox="0 0 12 12" width="12" height="12"><path d="M2 6h7M6.5 3 9.5 6l-3 3" fill="none" stroke="var(--tvy-color-border-strong)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  </span>
                )}
              </span>
              <div className="flex flex-col gap-1">
                <p className="tvy-label flex items-center gap-2 text-ink">
                  <span className="tvy-mono-s text-[10px] text-ink-3">{String(i + 1).padStart(2, "0")}</span>
                  {s.name}
                </p>
                <p className="tvy-body-s leading-[1.55] text-ink-2">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
        <hr className="tvy-divider my-5" />
        <div className="flex flex-wrap items-center gap-2">
          <TvBadge tone="success" icon="chain-confirm">finality states are explicit</TvBadge>
          <TvBadge tone="info" icon="evidence-chain">corrections are new evidence</TvBadge>
          <TvBadge tone="neutral" icon="sec-shield-check">no silent rewrites</TvBadge>
        </div>
      </TvCard>
    </motion.section>
  );
}

/* ================================= ACCESS TIERS ================================= */
/**
 * How people get in — one-click Explorer tour, free Contributor account,
 * institutional roles. The tiers are the gating made public: what each level
 * unlocks is stated in the same words the route guards use.
 */
export function TiersBand({ motionOn, onNavigate }: { motionOn: boolean; onNavigate: (v: string) => void }) {
  const { startTour, user } = useSession();
  const { push } = useToast();
  const [pending, setPending] = useState(false);

  const act = async (tierId: string, view: string) => {
    if (tierId === "tour" && !user) {
      setPending(true);
      try {
        await startTour();
        onNavigate("dashboard");
      } catch (error) {
        push({ title: "Demo unavailable", body: error instanceof Error ? error.message : "Try again shortly.", tone: "danger" });
      } finally {
        setPending(false);
      }
      return;
    }
    onNavigate(user && tierId === "tour" ? "dashboard" : view);
  };

  return (
    <motion.section {...REVEAL(motionOn)} id="access" aria-labelledby="tvy-access" className="flex flex-col gap-6 scroll-mt-24">
      <SectionHeading id="tvy-access" eyebrow="GETTING IN" title="Three ways in — one permission model">
        The one-click tour shows the platform working, read-only. A free Contributor account lets you take
        part. Institutional roles carry the operational depth. Every upgrade path is the same permission
        model the route guards enforce.
      </SectionHeading>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {DEMO_TIERS.map((t) => (
          <TvCard
            key={t.id}
            as="article"
            elevation={t.id === "tour" ? "medium" : "low"}
            padding="p-6"
            className={cx("flex flex-col gap-4", t.id === "tour" && "tvy-mat-atmos")}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-[var(--tvy-radius-lg)] border border-line bg-[var(--tvy-color-surface-workspace)] text-accent-text">
                <TavyraIcon name={t.icon} size={20} />
              </span>
              {t.id === "tour" && <TvBadge tone="accent" dot>fastest start</TvBadge>}
              {t.id === "member" && <TvBadge tone="success" icon="sys-dot-ok">no fee in prototype</TvBadge>}
              {t.id === "institutional" && <TvBadge tone="info" icon="sec-lock">evaluated with demo identities</TvBadge>}
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="tvy-h3 text-ink">{t.name}</h3>
              <p className="tvy-micro text-ink-3">{t.price.toUpperCase()}</p>
            </div>
            <p className="tvy-body-s leading-[1.6] text-ink-2">{t.body}</p>
            <ul className="flex flex-col gap-1.5" aria-label={`${t.name} includes`}>
              {t.includes.map((inc) => (
                <li key={inc} className="flex items-start gap-2 text-[13px] text-ink-2">
                  <TavyraIcon name="sys-dot-ok" size={14} className="mt-0.5 shrink-0 text-success" />
                  {inc}
                </li>
              ))}
            </ul>
            <div className="mt-auto">
              <TvButton
                variant={t.id === "tour" ? "primary" : "secondary"}
                iconEnd="nav-route"
                onClick={() => void act(t.id, t.view)}
                loading={pending && t.id === "tour"}
                disabled={pending}
              >
                {pending && t.id === "tour" ? "Starting demo…" : t.cta}
              </TvButton>
            </div>
          </TvCard>
        ))}
      </div>
    </motion.section>
  );
}

/* ================================ IDENTITY BAND ================================ */
/**
 * Public brand-identity band — an authored-identity story, not a portal entry.
 * The design-system authoring surfaces behind #/admin/* are reserved for the
 * commandant role and are never advertised here.
 */
export function IdentityBand({ motionOn, onNavigate }: { motionOn: boolean; onNavigate: (v: string) => void }) {
  const { theme, setTheme } = useTavyraPrefs();
  const themes: TavyraThemeName[] = ["abyss", "porcelain", "obsidian"];

  return (
    <motion.section {...REVEAL(motionOn)} id="identity" aria-labelledby="tvy-ds" className="flex flex-col gap-6 scroll-mt-24">
      <SectionHeading id="tvy-ds" eyebrow="AUTHORED IDENTITY" title="An identity you can verify">
        Every asset in this system is original and traceable: the emblem is computed vector geometry, the logotype is set in
        licensed Sora, icons and relay glyphs are hand-authored SVG constructions, and every colour, spacing and
        motion value resolves through a DTCG token pipeline. No generated imagery, no stock art, no recoloured kits.
      </SectionHeading>

      {/* Theme cards — applying one switches the whole page live */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3" role="group" aria-label="Operating environments — select to apply">
        {themes.map((t) => {
          const meta = THEME_LABELS[t];
          const active = theme === t;
          return (
            <button
              key={t}
              onClick={() => setTheme(t)}
              aria-pressed={active}
              className={cx(
                "tvy-focus-ring group flex flex-col gap-4 rounded-[var(--tvy-radius-xl)] border p-5 text-left transition-all",
                active
                  ? "border-[color-mix(in_srgb,var(--tvy-color-brand-accent)_55%,transparent)] bg-accent-subtle shadow-[var(--tvy-shadow-medium)]"
                  : "border-line-subtle bg-panel hover:border-line"
              )}
            >
              <div className="flex items-center justify-between">
                <EmblemMark size={30} />
                {active && <TvBadge tone="accent" icon="sys-dot-ok">active</TvBadge>}
              </div>
              <div className="flex flex-col gap-1.5">
                <p className="tvy-label text-ink">{meta.name}</p>
                <p className="tvy-body-s text-ink-2">{meta.description}</p>
                <p className="tvy-micro text-ink-3">{meta.appearance === "dark" ? "Dark surface" : "Light surface"} · click to apply live</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Governance stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { icon: "ana-donut", value: "3 tiers · DTCG", label: "Canonical token source" },
          { icon: "nav-grid", value: `${ICON_COUNT} originals`, label: "Hand-authored icons" },
          { icon: "agent-core", value: `${GLYPHS.length} marks`, label: "Relay glyph family" },
          { icon: "a11y-contrast", value: "WCAG 2.2 AA", label: "Contrast audit passed" },
        ].map((s) => (
          <TvCard key={s.label} elevation="low" padding="p-4" className="flex items-center gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--tvy-radius-lg)] border border-line bg-[var(--tvy-color-surface-workspace)] text-accent-text">
              <TavyraIcon name={s.icon} size={18} />
            </span>
            <div className="min-w-0">
              <p className="tvy-num truncate text-[16px] font-semibold text-ink">{s.value}</p>
              <p className="tvy-micro truncate text-ink-3">{s.label}</p>
            </div>
          </TvCard>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <TvButton variant="secondary" icon="a11y-focus" onClick={() => onNavigate("accessibility")}>Read the accessibility statement</TvButton>
        <TvButton variant="ghost" icon="sec-shield" onClick={() => onNavigate("auth")}>Sign in to the platform</TvButton>
      </div>
    </motion.section>
  );
}

/* =============================== GOVERNANCE BAND =============================== */

export function GovernanceBand({ motionOn }: { motionOn: boolean }) {
  const items = [
    {
      icon: "a11y-keyboard", title: "Accessible by contract",
      body: "WCAG 2.2 AA contrast on every theme, complete keyboard paths, visible focus, and a non-3D alternative for every spatial visualization.",
    },
    {
      icon: "sec-shield-check", title: "Honest by design",
      body: "The relay never fabricates activity. Live case records come from the API; the 3D scene uses clearly-labelled synthetic demonstration data.",
    },
    {
      icon: "gov-audit", title: "Reviewable end to end",
      body: "Live intake and lifecycle events are hash-chained. Institutional oversight, policy and fleet surfaces are concept demonstrations.",
    },
    {
      icon: "a11y-motion", title: "Respects its operator",
      body: "Reduced-motion, haptic and theme preferences are first-class platform settings — honoured on first paint, before the interface renders.",
    },
  ];
  return (
    <motion.section {...REVEAL(motionOn)} aria-labelledby="tvy-trust" className="flex flex-col gap-6">
      <SectionHeading id="tvy-trust" eyebrow="OPERATING ASSURANCE" title="Trust is infrastructure">
        TAVYRA is built for environments where the cost of a wrong belief is high. The guarantees below
        are structural — they hold because the platform cannot route around them.
      </SectionHeading>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {items.map((it) => (
          <TvCard key={it.title} as="article" elevation="low" padding="p-5" className="flex gap-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--tvy-radius-lg)] border border-line bg-[var(--tvy-color-surface-workspace)] text-accent-text">
              <TavyraIcon name={it.icon} size={20} />
            </span>
            <div className="flex flex-col gap-1.5">
              <h3 className="tvy-h4 text-ink">{it.title}</h3>
              <p className="tvy-body-s leading-[1.6] text-ink-2">{it.body}</p>
            </div>
          </TvCard>
        ))}
      </div>
    </motion.section>
  );
}

/* ==================================== FOOTER ==================================== */

export function LandingFooter({ onNavigate, user }: { onNavigate: (v: string) => void; user: TavyraAccount | null }) {
  const authed = user !== null;
  const columns: Array<{ title: string; links: Array<{ label: string; view: string; hint?: string }> }> = [
    {
      title: "Platform",
      links: [
        { label: "Signal intake", view: "intake" },
        { label: "Case directory", view: "cases" },
        { label: "Operations workspace", view: "operations" },
        { label: "Living Relay 3D engine", view: "relay3d" },
        { label: "Public transparency", view: "transparency" },
      ],
    },
    {
      title: "Trust & governance",
      links: [
        { label: "Accessibility statement", view: "accessibility" },
        { label: "Asset provenance registry", view: "admin/assets", hint: "admin" },
        { label: "Design system", view: "admin/overview", hint: "admin" },
      ],
    },
    {
      title: "Account",
      links: authed
        ? [
            { label: "Your workspace", view: "dashboard" },
            { label: "Account & preferences", view: "account" },
          ]
        : [
            { label: "One-click demo tour", view: "auth" },
            { label: "Create a free account", view: "signup" },
            { label: "Sign in with a demo identity", view: "auth" },
          ],
    },
  ];

  return (
    <footer aria-label="TAVYRA footer" className="mt-6 border-t border-line-subtle pt-10">
      <div className="grid grid-cols-1 gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <EmblemMark size={34} />
            <div>
              <Wordmark className="text-[15px]" />
              <p className="tvy-micro text-ink-3">The Living Relay</p>
            </div>
          </div>
          <p className="tvy-body-s max-w-[38ch] leading-[1.6] text-ink-2">
            Civic intelligence infrastructure for institutions that must be able to show their work.
          </p>
          <p className="tvy-mono-s text-[11px] text-ink-3">
            v1.0 · build 2026.11.25 · tokens: DTCG → CSS/TS
          </p>
        </div>
        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title} className="flex flex-col gap-3">
            <p className="tvy-label text-ink-2">{col.title}</p>
            <ul className="flex flex-col gap-2">
              {col.links.map((l) => (
                <li key={l.label}>
                  <button
                    onClick={() => onNavigate(l.view)}
                    className="tvy-focus-ring group flex items-center gap-1.5 rounded-[var(--tvy-radius-xs)] text-left text-[13px] text-ink-2 transition-colors hover:text-ink"
                  >
                    {l.label}
                    {l.hint === "admin" && (
                      <span className="tvy-micro flex items-center gap-0.5 text-ink-3 group-hover:text-ink-2">
                        <TavyraIcon name="sec-lock" size={11} label="restricted" /> admin
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <hr className="tvy-divider mt-10" />
      <div className="flex flex-wrap items-center justify-between gap-3 py-5">
        <p className="tvy-micro text-ink-3">© 2026 TAVYRA · original design system · AI Azimara</p>
        <p className="tvy-micro text-ink-3">{DEMO_DATA_LABEL} shown on this page is labelled as such — no fabricated live activity</p>
      </div>
    </footer>
  );
}
