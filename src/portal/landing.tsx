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
import { TvBadge, TvButton, TvIconButton } from "@tavyra/components/primitives";
import { useToast } from "@tavyra/components/overlays";
import { useTavyraPrefs } from "@tavyra/theme";
import { EmblemMark, Wordmark } from "@tavyra/components/navigation";
import { SignalRouteIllustration } from "@tavyra/illustrations/signal-route";
import { useSession, type TavyraAccount } from "@/lib/rbac";
import {
  CapabilitiesBand, RelayShowcase, ProvenanceBand, IdentityBand, GovernanceBand, TiersBand, LandingFooter,
} from "./landing-sections";

const NAV_LINKS = [
  { id: "platform", label: "Platform" },
  { id: "demo", label: "Demo" },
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
          <SignalRouteIllustration paused={diagramPaused} />
        </motion.div>
      </div>
    </section>
  );
}

/* ================================== DEMO BAND ================================== */

function DemoBand({ onNavigate }: { onNavigate: (v: string) => void }) {
  return (
    <section id="demo" aria-labelledby="tvy-demo-band-title" className="grid grid-cols-1 gap-6 rounded-[var(--tvy-radius-xl)] border border-line-subtle bg-panel p-6 md:p-8 lg:grid-cols-[1.1fr_0.9fr]">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <TvBadge tone="accent" dot>52-second walkthrough</TvBadge>
          <TvBadge tone="neutral">live product recording</TvBadge>
        </div>
        <h2 id="tvy-demo-band-title" className="tvy-h2 text-ink">See a signal become a verified case.</h2>
        <p className="tvy-body-s max-w-[60ch] leading-[1.65] text-ink-2">
          From resident report to hash-chained intake, triage, approval and resolution — recorded from the running product.
          The video has no narration; every screen is the real interface with synthetic demonstration data clearly labelled.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <TvButton variant="primary" icon="a11y-focus" onClick={() => onNavigate("judge")}>Open the judge briefing</TvButton>
          <TvButton variant="secondary" icon="sec-shield-check" onClick={() => onNavigate("status")}>View system status</TvButton>
        </div>
        <p className="tvy-micro text-ink-3">
          Reproducible lifecycle: intake → privacy check → risk score → duplicate check → proposal → human approval → execution receipt → verified resolution.
        </p>
      </div>
      <div className="overflow-hidden rounded-[var(--tvy-radius-lg)] border border-line-subtle bg-black">
        <video
          controls
          preload="metadata"
          poster="/og-tavyra.png"
          playsInline
          className="h-full max-h-[360px] w-full object-contain"
          aria-label="TAVYRA 52-second product walkthrough video"
        >
          <source src="/media/tavyra-demo.mp4" type="video/mp4" />
          <a href="/media/tavyra-demo.mp4" className="text-accent-text underline">Download the TAVYRA demo video</a>
        </video>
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
      <DemoBand onNavigate={onNavigate} />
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
