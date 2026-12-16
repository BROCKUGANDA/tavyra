"use client";
/**
 * TAVYRA loading language — a branded loading family that communicates
 * WHAT is happening, never a fake percentage. Every visual below maps to a
 * real operation class. Delayed appearance, timeout and cancellation are
 * first-class. The Relay Core is the identity carrier.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { TavyraIcon } from "@tavyra/icons";
import { TvButton, TvProgress, TvSkeleton, cx } from "../components/primitives";
import { useMotion } from "@tavyra/motion";
import { ErrorState, type TavyraErrorCode } from "./errors";

/* --------------------------- delayed visibility ----------------------------- */

/** Delays mounting children to avoid loading flicker on fast operations. */
export function DelayedShow({ show, delay = 180, children }: { show: boolean; delay?: number; children: ReactNode }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    // Both transitions resolve in a timer callback — never a cascading sync render.
    const t = setTimeout(() => setVisible(show), show ? delay : 0);
    return () => clearTimeout(t);
  }, [show, delay]);
  return visible ? <>{children}</> : null;
}

/* -------------------------------- RelayPulse -------------------------------- */
/** Brand loader: three orbital paths + breathing core. */
export function RelayLoader({ size = 64, label, hint }: { size?: number; label?: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center gap-4" role="status" aria-live="polite">
      <svg viewBox="0 0 128 128" width={size} height={size} aria-hidden>
        <g fill="none" strokeLinecap="round">
          <g stroke="var(--tvy-color-brand-accent)" strokeWidth={6} className="motion-safe:animate-[tvy-orbit-spin_6s_linear_infinite]" style={{ transformOrigin: "64px 64px" }}>
            <path d="M 50.40 105.85 A 44 44 0 1 1 77.60 105.85" opacity={0.9} />
          </g>
          <g stroke="var(--tvy-color-brand-accent)" strokeWidth={5} opacity={0.5} className="motion-safe:animate-[tvy-orbit-spin_4.5s_linear_infinite_reverse]" style={{ transformOrigin: "64px 64px" }}>
            <path d="M 69.56 32.49 A 32 32 0 0 1 69.56 95.51" />
            <path d="M 58.44 95.51 A 32 32 0 0 1 58.44 32.49" />
          </g>
          <circle cx="64" cy="64" r="9.5" fill="var(--tvy-color-brand-accent)" className="motion-safe:animate-[tvy-core-pulse_1.8s_var(--tvy-motion-easing-standard)_infinite]" style={{ transformOrigin: "64px 64px" }} />
        </g>
      </svg>
      {label && <p className="tvy-label text-ink-2">{label}</p>}
      {hint && <p className="tvy-body-s max-w-[44ch] text-center text-ink-3">{hint}</p>}
    </div>
  );
}

/* ------------------------------ Evidence scan ------------------------------- */
/** A scan line traversing a document frame — evidence assessment. */
export function EvidenceScan({ label = "Assessing evidence" }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col items-center gap-3">
      <div className="relative h-28 w-44 overflow-hidden rounded-[var(--tvy-radius-md)] border border-line bg-[var(--tvy-color-surface-sunken)]">
        <div className="absolute inset-6 flex flex-col gap-2 opacity-40">
          <TvSkeleton className="h-2 w-3/4" rounded="rounded" />
          <TvSkeleton className="h-2 w-1/2" rounded="rounded" />
          <TvSkeleton className="h-2 w-2/3" rounded="rounded" />
          <TvSkeleton className="h-2 w-1/3" rounded="rounded" />
        </div>
        <div className="absolute inset-x-0 top-0 h-8 motion-safe:animate-[tvy-scanline_2.1s_var(--tvy-motion-easing-standard)_infinite]"
          style={{ background: "linear-gradient(to bottom, transparent, var(--tvy-color-brand-accentsubtle), var(--tvy-color-brand-accent))", opacity: 0.55 }} />
        <div className="absolute inset-x-6 top-3 flex justify-between">
          <span className="tvy-mono-s text-[9px] text-ink-3">EVIDENCE SCAN</span>
          <span className="tvy-mono-s text-[9px] text-accent-text">VERA</span>
        </div>
      </div>
      <p className="tvy-micro text-ink-3">{label} — provenance, duplicates, conflicts</p>
    </div>
  );
}

/* --------------------------- Network synchronization ------------------------ */
export function NetworkSync({ nodes = 6, label = "Synchronizing network" }: { nodes?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col items-center gap-3">
      <svg viewBox="0 0 120 48" width="160" height="64" aria-hidden>
        <g fill="none" stroke="var(--tvy-color-border-default)" strokeWidth={1.25}>
          <path d="M12 24h96" />
        </g>
        <g fill="none" stroke="var(--tvy-color-brand-accent)" strokeWidth={1.75} strokeLinecap="round">
          {Array.from({ length: nodes }).map((_, i) => (
            <circle key={i} cx={12 + i * (96 / (nodes - 1))} cy="24" r="4"
              className="motion-safe:animate-[tvy-core-pulse_1.5s_ease-in-out_infinite]"
              style={{ animationDelay: `${i * 0.22}s`, transformOrigin: `${12 + i * (96 / (nodes - 1))}px 24px` }} />
          ))}
        </g>
        <g fill="var(--tvy-color-signal-incoming)">
          <circle cx="18" cy="24" r="2" />
        </g>
      </svg>
      <p className="tvy-micro text-ink-3">{label}</p>
    </div>
  );
}

/* --------------------------- Geographic tile loading ------------------------ */
export function GeoTileLoading({ label = "Loading geographic tiles" }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-3">
      <div className="grid grid-cols-4 gap-1.5">
        {Array.from({ length: 12 }).map((_, i) => (
          <TvSkeleton key={i} className="aspect-[4/3]" rounded="rounded-[var(--tvy-radius-sm)]" />
        ))}
      </div>
      <p className="tvy-micro text-ink-3">{label} — progressive, non-blocking</p>
    </div>
  );
}

/* ----------------------------- Agent activation ----------------------------- */
export function AgentActivation({ glyph = "sera", name = "SERA", stage = "Understanding signal" }: {
  glyph?: string; name?: string; stage?: string;
}) {
  const { enabled } = useMotion();
  return (
    <div role="status" aria-live="polite" aria-label={`${name}: ${stage}`} className="flex items-center gap-4">
      <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden>
        <circle cx="24" cy="24" r="20" fill="none" stroke="var(--tvy-color-border-default)" strokeWidth={1.5} />
        <circle cx="24" cy="24" r="20" fill="none" stroke="var(--tvy-color-brand-accent)" strokeWidth={2}
          strokeDasharray="30 96" strokeLinecap="round"
          className="motion-safe:animate-[tvy-orbit-spin_2.4s_linear_infinite]" style={{ transformOrigin: "24px 24px" }} />
        <path d="M10 24h4M14 24l3-7 3 14 3-11 2 4h3" transform="translate(3.5 0)" fill="none"
          stroke={enabled ? "var(--tvy-color-signal-ai)" : "var(--tvy-color-text-secondary)"} strokeWidth={2} strokeLinecap="round" />
      </svg>
      <div>
        <p className="text-[13px] font-semibold text-ink">{name}</p>
        <p className="tvy-body-s text-ink-3">{stage}</p>
      </div>
    </div>
  );
}

/* ----------------------------- Proof construction ---------------------------- */
export function ProofConstruction({ stage = "Assembling evidence commitments" }: { stage?: string }) {
  return (
    <div role="status" aria-label={stage} className="flex flex-col items-center gap-3">
      <svg viewBox="0 0 96 40" width="192" height="80" aria-hidden>
        <g fill="none" stroke="var(--tvy-color-brand-accent)" strokeWidth={1.75} strokeLinecap="round">
          {Array.from({ length: 5 }).map((_, i) => (
            <rect key={i} x={8 + i * 18} y={16} width={10} height={14} rx={2}
              className="motion-safe:animate-[tvy-core-pulse_1.8s_ease-in-out_infinite]"
              style={{ animationDelay: `${i * 0.25}s`, transformOrigin: `${13 + i * 18}px 23px` }} />
          ))}
          <path d="M18 23h4M36 23h4M54 23h4M72 23h4" opacity={0.5} />
        </g>
      </svg>
      <p className="tvy-micro text-ink-3">{stage}</p>
    </div>
  );
}

/* ---------------------------- Blockchain confirmation ------------------------ */
export function ChainConfirmation({ chain = "ETH", confirmations = 3, required = 12 }: { chain?: string; confirmations?: number; required?: number }) {
  return (
    <div role="status" aria-label={`Awaiting ${chain} finality`} className="flex w-full flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <span className="tvy-label text-ink-2">Chain confirmation</span>
        <span className="tvy-mono-s text-ink-3">{chain} · {confirmations}/{required}</span>
      </div>
      <TvProgress value={(confirmations / required) * 100} label={`${chain} confirmations`} />
      <p className="tvy-micro text-ink-3">Finality reported by the chain — never simulated.</p>
    </div>
  );
}

/* ---------------------------- Data reconciliation ---------------------------- */
export function DataReconciliation({ checked = 0, total, label = "Reconciling records" }: { checked?: number; total?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className="flex w-full flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <span className="tvy-label text-ink-2">{label}</span>
        {total != null && <span className="tvy-mono-s text-ink-3">{checked}/{total}</span>}
      </div>
      {total != null && checked != null ? (
        <TvProgress value={(checked / Math.max(total, 1)) * 100} label={label} />
      ) : (
        <TvProgress indeterminate label={label} />
      )}
    </div>
  );
}

/* ------------------------------- Route skeleton ------------------------------ */
export function RouteSkeleton({ variant = "dashboard" }: { variant?: "dashboard" | "detail" | "table" }) {
  return (
    <div aria-busy="true" aria-label="Loading content" className="flex flex-col gap-4">
      <TvSkeleton className="h-8 w-56" />
      {variant === "dashboard" && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <TvSkeleton key={i} className="h-[120px]" rounded="rounded-[var(--tvy-radius-lg)]" />)}
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <TvSkeleton className="h-[280px] lg:col-span-2" rounded="rounded-[var(--tvy-radius-lg)]" />
            <TvSkeleton className="h-[280px]" rounded="rounded-[var(--tvy-radius-lg)]" />
          </div>
        </>
      )}
      {variant === "table" && (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 7 }).map((_, i) => <TvSkeleton key={i} className="h-11" rounded="rounded-[var(--tvy-radius-md)]" />)}
        </div>
      )}
      {variant === "detail" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="flex flex-col gap-3"><TvSkeleton className="h-40" rounded="rounded-[var(--tvy-radius-lg)]" /><TvSkeleton className="h-64" rounded="rounded-[var(--tvy-radius-lg)]" /></div>
          <TvSkeleton className="h-[320px]" rounded="rounded-[var(--tvy-radius-lg)]" />
          <div className="flex flex-col gap-3"><TvSkeleton className="h-28" rounded="rounded-[var(--tvy-radius-lg)]" /><TvSkeleton className="h-52" rounded="rounded-[var(--tvy-radius-lg)]" /></div>
        </div>
      )}
      <span className="sr-only">Content is loading. Layout dimensions are preserved.</span>
    </div>
  );
}

/** Operation loader selector by operation class (single sanctioned entry point). */
export function OperationLoader({ operation }: { operation: "init" | "route" | "agent" | "upload" | "data" | "map" | "3d" | "action" }) {
  const meta: Record<typeof operation, { label: string; hint: string }> = {
    init: { label: "Initializing TAVYRA", hint: "Establishing secure context. Stages shown reflect real operations only." },
    route: { label: "Loading view", hint: "Preserving layout while data arrives." },
    agent: { label: "Agent working", hint: "Live stages are reported by the orchestration engine." },
    upload: { label: "Uploading", hint: "Submission is confirmed only after durable server acceptance." },
    data: { label: "Loading data", hint: "Grounded in your authorized records." },
    map: { label: "Preparing map", hint: "Tiles load progressively and never block case data." },
    "3d": { label: "Preparing visualization", hint: "A static equivalent is always available." },
    action: { label: "Executing approved action", hint: "Execution receipts distinguish submitted, accepted and confirmed." },
  };
  return <RelayLoader size={56} label={meta[operation].label} hint={meta[operation].hint} />;
}

/* ---------------------------- Loading lifecycle ------------------------------ */

/**
 * Operation-scoped loading wrapper: delayed appearance (no flicker), timeout
 * escalation to a branded error state, and optional cancellation.
 */
export function LoadingContainer({
  active, label, hint, timeoutMs = 15000, delay = 180, timeoutCode = "CONNECTION_UNAVAILABLE",
  onTimeout, onRetry, onCancel, children,
}: {
  active: boolean;
  label: string;
  hint?: string;
  timeoutMs?: number;
  delay?: number;
  timeoutCode?: TavyraErrorCode;
  onTimeout?: () => void;
  onRetry?: () => void;
  onCancel?: () => void;
  children: ReactNode;
}) {
  const [visible, setVisible] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const onTimeoutRef = useRef(onTimeout);
  useEffect(() => {
    onTimeoutRef.current = onTimeout;
  }, [onTimeout]);

  useEffect(() => {
    if (!active) {
      setVisible(false);
      setTimedOut(false);
      return;
    }
    setTimedOut(false);
    const showTimer = setTimeout(() => setVisible(true), delay);
    const timeoutTimer = setTimeout(() => {
      setTimedOut(true);
      onTimeoutRef.current?.();
    }, timeoutMs);
    return () => {
      clearTimeout(showTimer);
      clearTimeout(timeoutTimer);
    };
  }, [active, delay, timeoutMs]);

  if (!active) return <>{children}</>;
  if (timedOut) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        <ErrorState code={timeoutCode} compact onRetry={onRetry} />
      </div>
    );
  }
  if (!visible) return null;
  return (
    <div
      role="status"
      aria-busy="true"
      className="flex flex-col items-center gap-4 rounded-[var(--tvy-radius-lg)] border border-line-subtle bg-panel p-6"
    >
      <RelayLoader label={label} hint={hint} size={56} />
      {onCancel && <TvButton variant="secondary" size="sm" onClick={onCancel}>Cancel</TvButton>}
    </div>
  );
}

export { cx };
