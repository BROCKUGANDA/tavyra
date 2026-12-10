"use client";
/**
 * TAVYRA flagship landing page.
 * Product chrome (sticky glass nav) · hero with authored signal-route geometry ·
 * capability, relay, provenance, design-system and governance bands · footer.
 *
 * Single-route deployment contract: the landing is the default hash view of the
 * one visible route and speaks to the portal through the shared `onNavigate`
 * channel. In-page anchors use scripted scrolling — never `href="#…"`, which
 * would collide with the hash router.
 */
import { useState } from "react";
import { motion } from "framer-motion";
import { TvBadge, TvButton, TvIconButton } from "@/ds/primitives";
import { useToast } from "@/ds/overlays";
import { useTavyraPrefs } from "@/ds/theme";
import { EmblemMark, Wordmark } from "@/ds/navigation";
import { useSession, type TavyraAccount } from "@/lib/rbac";
import {
  CapabilitiesBand, RelayShowcase, ProvenanceBand, IdentityBand, GovernanceBand, TiersBand, LandingFooter,
} from "./landing-sections";

const NAV_LINKS = [
  { id: "platform", label: "Platform" },
  { id: "relay", label: "Living Relay" },
  { id: "provenance", label: "Provenance" },
  { id: "identity", label: "Identity" },
  { id: "access", label: "Access" },
];

/* ================================ PRODUCT NAV ================================ */

function LandingNav({ onNavigate, onOpenPalette, user }: { onNavigate: (v: string) => void; onOpenPalette: () => void; user: TavyraAccount | null }) {
  const { motionEnabled } = useTavyraPrefs();
  const { startTour } = useSession();
  const { push } = useToast();
  const [pending, setPending] = useState(false);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({
      behavior: motionEnabled ? "smooth" : "auto",
      block: "start",
    });
  };

  const oneClickDemo = async () => {
    setPending(true);
    try {
      await startTour();
      onNavigate("dashboard");
    } catch (error) {
      push({ title: "Demo unavailable", body: error instanceof Error ? error.message : "Try again shortly.", tone: "danger" });
    } finally {
      setPending(false);
    }
  };

  return (
    <header className="tvy-mat-glass sticky top-0 z-40 border-x-0 border-t-0">
      <div className="mx-auto flex h-16 w-full max-w-[1240px] items-center gap-6 px-4 md:px-8">
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: motionEnabled ? "smooth" : "auto" })}
          className="tvy-focus-ring flex items-center gap-3 rounded-[var(--tvy-radius-md)]"
          aria-label="TAVYRA — back to top"
        >
          <EmblemMark size={30} />
          <Wordmark className="text-[16px]" />
        </button>

        <nav aria-label="Landing sections" className="hidden flex-1 items-center gap-1 lg:flex">
          {NAV_LINKS.map((l) => (
            <button
              key={l.id}
              onClick={() => scrollTo(l.id)}
              className="tvy-focus-ring rounded-[var(--tvy-radius-md)] px-3 py-2 text-[13px] font-medium text-ink-2 transition-colors hover:bg-[var(--tvy-color-action-ghost)] hover:text-ink"
            >
              {l.label}
            </button>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <TvIconButton
            icon="gov-audit"
            label="Open command palette"
            size={32}
            onClick={onOpenPalette}
            className="border border-line text-ink-2 hover:text-ink sm:hidden"
          />
          {user ? (
            <TvButton variant="primary" size="sm" iconEnd="nav-route" onClick={() => onNavigate("dashboard")} className="whitespace-nowrap">
              <span className="hidden sm:inline">Open your workspace</span>
              <span className="sm:hidden">Workspace</span>
            </TvButton>
          ) : (
            <>
              <TvButton variant="accentOutline" size="sm" icon="a11y-focus" onClick={() => void oneClickDemo()} loading={pending} disabled={pending} className="max-sm:!hidden whitespace-nowrap">
                {pending ? "Starting demo…" : "Try the live demo"}
              </TvButton>
              <TvButton variant="primary" size="sm" icon="sec-shield" onClick={() => onNavigate("signup")} className="whitespace-nowrap">
                <span className="hidden sm:inline">Sign up free</span>
                <span className="sm:hidden">Sign up</span>
              </TvButton>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

/* ================================ HERO DIAGRAM ================================ */
/**
 * Authored signal-route geometry — the emblem's relay arcs extended into a
 * three-stage route: source → relay core → resolution. Pure token-driven SVG;
 * flow dashes animate only when motion is enabled (CSS keyframes already gate
 * on prefers-reduced-motion / data-motion).
 */
function HeroRouteDiagram({ paused }: { paused: boolean }) {
  return (
    <svg
      viewBox="0 0 520 400"
      className="h-auto w-full"
      role="img"
      aria-label="Diagram: civic signals flow from sources through the TAVYRA relay core to verified public resolutions"
    >
      <defs>
        <radialGradient id="tvy-hero-glow" cx="50%" cy="46%" r="55%">
          <stop offset="0%" stopColor="var(--tvy-color-brand-accent)" stopOpacity="0.16" />
          <stop offset="60%" stopColor="var(--tvy-color-brand-accent)" stopOpacity="0.04" />
          <stop offset="100%" stopColor="var(--tvy-color-brand-accent)" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* atmosphere */}
      <rect x="0" y="0" width="520" height="400" fill="url(#tvy-hero-glow)" rx="20" />
      {/* graticule */}
      <g stroke="var(--tvy-color-map-graticule)" strokeWidth="0.6" opacity="0.5">
        {Array.from({ length: 9 }, (_, i) => (
          <line key={`v${i}`} x1={40 + i * 55} y1="20" x2={40 + i * 55} y2="380" />
        ))}
        {Array.from({ length: 8 }, (_, i) => (
          <line key={`h${i}`} x1="20" y1={30 + i * 50} x2="500" y2={30 + i * 50} />
        ))}
      </g>

      {/* relay arcs — the emblem geometry, recomposed concentric around the core */}
      <g fill="none" strokeLinecap="round" transform="translate(260 205) scale(1.9) translate(-64 -64)">
        <path d="M 50.40 105.85 A 44 44 0 1 1 77.60 105.85" stroke="var(--tvy-color-brand-accent)" strokeWidth={4.5} opacity={0.95} />
        <path d="M 69.56 32.49 A 32 32 0 0 1 69.56 95.51 M 58.44 95.51 A 32 32 0 0 1 58.44 32.49" stroke="var(--tvy-color-brand-accent)" strokeWidth={4} opacity={0.55} />
        <path d="M 70.84 45.21 A 20 20 0 0 1 70.84 82.79 M 57.16 82.79 A 20 20 0 0 1 57.16 45.21" stroke="var(--tvy-color-brand-accent)" strokeWidth={5} opacity={0.35} />
        <path d="M 64 28 L 64 40" stroke="var(--tvy-color-brand-accent)" strokeWidth={4.5} opacity={0.95} />
      </g>
      {/* core + pulse */}
      <g transform="translate(260 205)">
        <circle r="11" fill="var(--tvy-color-brand-accent)" />
        <circle r="4.5" fill="var(--tvy-color-surface-canvas)" />
        <circle r="11" fill="none" stroke="var(--tvy-color-brand-accent)" strokeWidth="2" opacity={0.55} style={{ animation: "tvy-core-pulse-lg 3.2s var(--tvy-motion-easing-standard) infinite", animationPlayState: paused ? "paused" : "running" }} />
      </g>

      {/* flowing evidence arcs — left in, right out */}
      <g fill="none" strokeDasharray="4 8" style={{ animation: "tvy-dash-flow 1.6s linear infinite", animationPlayState: paused ? "paused" : "running" }}>
        <path d="M 70 305 C 130 300 180 268 232 226" stroke="var(--tvy-color-signal-incoming)" strokeWidth="2.4" />
        <path d="M 60 140 C 120 128 175 128 226 150" stroke="var(--tvy-color-signal-correlated)" strokeWidth="2.4" />
        <path d="M 290 216 C 350 258 400 292 452 300" stroke="var(--tvy-color-signal-verified)" strokeWidth="2.4" />
        <path d="M 292 156 C 345 132 400 126 456 136" stroke="var(--tvy-color-signal-action)" strokeWidth="2.4" />
      </g>

      {/* source / resolution nodes */}
      {[
        { x: 62, y: 308, c: "var(--tvy-color-signal-incoming)", l: "SOURCE" },
        { x: 52, y: 138, c: "var(--tvy-color-signal-correlated)", l: "AGENTS" },
        { x: 458, y: 303, c: "var(--tvy-color-signal-verified)", l: "RESOLVED" },
        { x: 462, y: 134, c: "var(--tvy-color-signal-action)", l: "ANCHORED" },
      ].map((n) => (
        <g key={n.l} transform={`translate(${n.x} ${n.y})`}>
          <circle r="9" fill="var(--tvy-color-surface-panel)" stroke={n.c} strokeWidth="2.4" />
          <circle r="3.5" fill={n.c} />
          <circle r="9" fill="none" stroke={n.c} strokeWidth="1.5" opacity={0.55} style={{ animation: "tvy-blip 2.6s var(--tvy-motion-easing-standard) infinite", animationPlayState: paused ? "paused" : "running" }} />
          <text y="-18" textAnchor="middle" fontSize="10" letterSpacing="0.14em" fontWeight="600" fill="var(--tvy-color-text-muted)" fontFamily="var(--tvy-typography-family-mono)">{n.l}</text>
        </g>
      ))}

      {/* finality ticks */}
      <g fontFamily="var(--tvy-typography-family-mono)" fontSize="10" fill="var(--tvy-color-text-muted)" letterSpacing="0.1em">
        <text x="260" y="352" textAnchor="middle">RELAY CORE · LIVING</text>
        <text x="260" y="50" textAnchor="middle" fill="var(--tvy-color-brand-accenttext)">PROVENANCE CHAIN ATTACHED AT EVERY STAGE</text>
      </g>
    </svg>
  );
}

/* ==================================== HERO ==================================== */

function Hero({ onNavigate, user }: { onNavigate: (v: string) => void; user: TavyraAccount | null }) {
  const { motionEnabled } = useTavyraPrefs();
  const { startTour } = useSession();
  const { push } = useToast();
  const [pending, setPending] = useState(false);
  const [diagramPaused, setDiagramPaused] = useState(false);
  const fade = motionEnabled ? { duration: 0.6, ease: [0, 0, 0.2, 1] as const } : { duration: 0 };

  const oneClickDemo = async () => {
    setPending(true);
    try {
      await startTour();
      onNavigate("dashboard");
    } catch (error) {
      push({ title: "Demo unavailable", body: error instanceof Error ? error.message : "Try again shortly.", tone: "danger" });
    } finally {
      setPending(false);
    }
  };

  return (
    <section aria-labelledby="tvy-hero-title" className="relative overflow-hidden rounded-[var(--tvy-radius-2xl)] border border-line-subtle">
      <div aria-hidden className="tvy-grad-abyss absolute inset-0" />
      <div aria-hidden className="tvy-grad-topographic absolute inset-0 opacity-[0.35]" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(55% 70% at 82% 20%, color-mix(in srgb, var(--tvy-color-brand-accent) 16%, transparent) 0%, transparent 60%), radial-gradient(45% 55% at 8% 88%, color-mix(in srgb, var(--tvy-color-signal-ai) 10%, transparent) 0%, transparent 55%)",
        }}
      />

      <div className="relative grid grid-cols-1 items-center gap-10 p-7 md:p-12 lg:grid-cols-[1.15fr_0.85fr] lg:p-14">
        <motion.div initial={motionEnabled ? { opacity: 0, y: 14 } : false} animate={{ opacity: 1, y: 0 }} transition={fade} className="flex flex-col gap-6">
          <div className="flex items-center gap-3">
            <TvBadge tone="accent" icon="sys-dot-ok">v1.0 · functional prototype</TvBadge>
            <TvBadge tone="neutral">civic intelligence infrastructure</TvBadge>
          </div>
          <h1 id="tvy-hero-title" className="tvy-display-xl text-balance text-ink">
            Where civic signals become <span className="text-accent-text">verified action</span>.
          </h1>
          <p className="tvy-body-l tvy-measure text-ink-2">
            TAVYRA turns community reports into private, persistent cases. A deterministic agent normalizes and
            redacts the report, scores urgency, checks duplicates and records every step on a verifiable hash chain.
            Operators propose, approve and verify the response.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <TvButton variant="primary" size="lg" icon="a11y-focus" onClick={() => void oneClickDemo()} loading={pending} disabled={pending}>
              {pending ? "Starting the demo…" : "Try the live demo — one click"}
            </TvButton>
            <TvButton variant="accentOutline" size="lg" icon="sec-shield" onClick={() => onNavigate("signup")}>
              Create a free account
            </TvButton>
            <TvButton variant="ghost" size="lg" icon="a11y-focus" onClick={() => onNavigate("accessibility")} className="hidden sm:inline-flex">
              Accessibility
            </TvButton>
          </div>
          <dl className="mt-2 grid grid-cols-3 gap-4 border-t border-line-subtle pt-5 sm:max-w-[520px]">
            {[
              { v: "4", k: "deterministic intake tools" },
              { v: "6", k: "persisted lifecycle stages" },
              { v: "1", k: "verifiable event chain" },
            ].map((s) => (
              <div key={s.k}>
                <dt className="sr-only">{s.k}</dt>
                <dd className="tvy-num text-[22px] font-semibold text-ink">{s.v}</dd>
                <dd className="tvy-micro mt-0.5 text-ink-3">{s.k}</dd>
              </div>
            ))}
          </dl>
        </motion.div>

        <motion.div
          initial={motionEnabled ? { opacity: 0, scale: 0.985 } : false}
          animate={{ opacity: 1, scale: 1 }}
          transition={fade}
          className="tvy-shadow-high relative rounded-[var(--tvy-radius-xl)] border border-line-subtle bg-[color-mix(in_srgb,var(--tvy-color-surface-panel)_72%,transparent)] p-4 md:p-6"
        >
          {motionEnabled && (
            <TvIconButton
              icon={diagramPaused ? "nav-route" : "sys-pause"}
              label={diagramPaused ? "Resume hero animation" : "Pause hero animation"}
              aria-pressed={diagramPaused}
              size={32}
              onClick={() => setDiagramPaused((value) => !value)}
              className="absolute right-2 top-2 z-10 border border-line bg-panel text-ink-2 hover:text-ink"
            />
          )}
          <HeroRouteDiagram paused={diagramPaused} />
        </motion.div>
      </div>
    </section>
  );
}

/* ================================ COMPOSITION ================================ */

export function LandingView({ onNavigate, onOpenPalette, user }: { onNavigate: (v: string) => void; onOpenPalette: () => void; user: TavyraAccount | null }) {
  const { motionEnabled } = useTavyraPrefs();

  return (
    <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-16 px-4 py-8 md:px-8 md:py-12">
      <LandingNav onNavigate={onNavigate} onOpenPalette={onOpenPalette} user={user} />
      <Hero onNavigate={onNavigate} user={user} />
      <CapabilitiesBand motionOn={motionEnabled} onNavigate={onNavigate} />
      <RelayShowcase motionOn={motionEnabled} onNavigate={onNavigate} />
      <ProvenanceBand motionOn={motionEnabled} />
      <IdentityBand motionOn={motionEnabled} onNavigate={onNavigate} />
      <GovernanceBand motionOn={motionEnabled} />
      <TiersBand motionOn={motionEnabled} onNavigate={onNavigate} />
      <LandingFooter onNavigate={onNavigate} user={user} />
    </div>
  );
}
