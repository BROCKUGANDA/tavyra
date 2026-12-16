"use client";
/**
 * TAVYRA authored illustration — the emblem relay arcs extended into a
 * three-stage signal route. Pure token-driven SVG; hand-authored geometry.
 */
export function SignalRouteIllustration({ paused }: { paused: boolean }) {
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
