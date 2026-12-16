/**
 * TAVYRA RELAY GLYPH SYSTEM — proprietary symbol family.
 *
 * CONSTRUCTION GRID (48 units, C=(24,24)):
 *  · Structural circle radii: 6 / 12 / 18 / 21 (4-step luminous ladder).
 *  · Node diameters: 3 (minor), 5 (major), 7 (core).
 *  · Stroke: structural 2.5, fine 1.75. Round caps. Angular snap: 15°.
 *  · Fills are reserved for signal-carrying elements (cores, terminals).
 *  · Every glyph is geometrically constructed — no illustration, no emoji.
 *  · Glyphs must survive: 16px interface dots, 96px display renders,
 *    and 3D geometry references (they define profile curves).
 *  · Animated mode: sub-elements tagged with data-anim accept CSS motion.
 *
 * The family encodes the TAVYRA operating model:
 * signals → understanding → verification → authorization → action → resolution.
 */
import type { ReactElement } from "react";

export interface GlyphMeta {
  id: string;
  label: string;
  family: "core" | "agent";
  meaning: string;
  construction: string;
}

export const GLYPHS: GlyphMeta[] = [
  { id: "relay-core", label: "Relay Core", family: "core", meaning: "The TAVYRA network itself — community intelligence in motion.", construction: "Three orbital arcs r=18/13/8 on 15° snaps, core node d=7, signal terminal at 210°." },
  { id: "community-node", label: "Community Node", family: "core", meaning: "A community and its members.", construction: "Hexagon r=18 (vertex snap 30°), six spokes r=12, core d=5." },
  { id: "signal-pin", label: "Signal Pin", family: "core", meaning: "An incoming community signal.", construction: "Teardrop r=13 with 90° tail, inner waveform 3 bars, apex node d=3." },
  { id: "proof-knot", label: "Proof Knot", family: "core", meaning: "Evidence bound into verifiable proof.", construction: "Three interlocked rounded chords r=9 offset 120°, overbind node d=3 at 90°." },
  { id: "evidence-orbit", label: "Evidence Orbit", family: "core", meaning: "Evidence under continuous verification.", construction: "Ring r=16, elliptical orbit rx=19/ry=7 at −30°, satellite d=3 at orbit apex." },
  { id: "route-arc", label: "Route Arc", family: "core", meaning: "Case routing between organizations.", construction: "Arc r=18 from 150°→30°, terminal nodes d=5, waypoint d=3 at apex." },
  { id: "action-seal", label: "Action Seal", family: "core", meaning: "Human-authorized action.", construction: "Scalloped seal r=15 (12 scallops), authority check 2.5 stroke, base bar." },
  { id: "human-gate", label: "Human Gate", family: "core", meaning: "Human decision point in the relay.", construction: "Gate posts 12 apart, lintel r=12 arc, person node d=5 passing the threshold." },
  { id: "impact-pulse", label: "Impact Pulse", family: "core", meaning: "Measured community outcome.", construction: "Outer ring r=20, radial pulse polyline 7 points, centre node d=5." },
  { id: "cluster-mesh", label: "Cluster Mesh", family: "core", meaning: "Correlated incident clusters.", construction: "Five nodes (d=5/3) on r=12 pentagon, full mesh 1.75 stroke, hub d=7." },
  { id: "echo-ring", label: "Echo Ring", family: "core", meaning: "Duplicate detection and recurrence.", construction: "Twin rings r=16/11 offset 3, intersection dots d=3, baseline chord." },
  { id: "resolve-mark", label: "Resolve Mark", family: "core", meaning: "Verified resolution.", construction: "Check 2.5 stroke inside double arc r=16/19 open at 45°, terminal d=3." },
  { id: "trust-seal", label: "Trust Seal", family: "core", meaning: "Earned public trust through verified handling.", construction: "Concentric rings r=18/12, central core d=5, witness nodes d=3 at 90°/270°." },
  { id: "jurisdiction-gate", label: "Jurisdiction Gate", family: "core", meaning: "The responsible authority and its boundary.", construction: "Square boundary r=18 with corner brackets, inner circle r=9, authority core d=5, gate opening at 0°." },
  { id: "infra-spine", label: "Infrastructure Spine", family: "core", meaning: "The operational infrastructure carrying the relay.", construction: "Vertical spine y 6→42, branch nodes d=5 snapped at 30°/150°, base crossbar r=12." },
  { id: "chain-anchor", label: "Chain Anchor", family: "core", meaning: "A proof commitment anchored to a chain.", construction: "Two interlocked loops r=6 on the vertical axis, anchor stem to y=40, terminal node d=5." },
  { id: "org-constellation", label: "Organisation Constellation", family: "core", meaning: "A federated organisation and its connected units.", construction: "Hub d=5, six satellites d=3 at 60° intervals on r=18, fine 1.75 links, one open arc for federation." },
  { id: "sera", label: "SERA", family: "agent", meaning: "Signal Intake — understands incoming community information.", construction: "Circle r=20, waveform 5 bars (heights 4/8/12/8/4), base chord." },
  { id: "orin", label: "ORIN", family: "agent", meaning: "Context Intelligence — builds situational context.", construction: "Nested lenses: ellipses rx=18/12/6 rotated 0°/30°/60°, core d=3." },
  { id: "vera", label: "VERA", family: "agent", meaning: "Evidence Assessment — establishes evidence quality.", construction: "Two interlaced loops r=9 offset ±4, verification tick, provenance dot d=3." },
  { id: "juris", label: "JURIS", family: "agent", meaning: "Jurisdiction Resolution — finds the responsible organization.", construction: "Corner brackets on r=18 square snap, centre pillar, authority dot d=5." },
  { id: "atlas", label: "ATLAS", family: "agent", meaning: "Action Planning — turns verified cases into executable plans.", construction: "Route polyline 4 waypoints on grid, compass needle 2.5 stroke at 45°." },
  { id: "steward", label: "STEWARD", family: "agent", meaning: "Resolution Management — maintains execution continuity.", construction: "Shield arc r=18 at −90°→90°, orbit ring r=12 dashed, watch node d=3." },
  { id: "vectra", label: "VECTRA", family: "agent", meaning: "Impact Intelligence — measures system-level outcomes.", construction: "Rising bars 3/5/7/9 on baseline, enclosing arc r=18, trend node d=3." },
];

const st = { fill: "none", stroke: "currentColor", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

/* ------------------------------- core glyphs ------------------------------- */

const CORE: Record<string, ReactElement> = {
  "relay-core": (
    <g {...st} strokeWidth={2.5}>
      <path d="M24 6 A18 18 0 1 1 8.3 33" data-anim="orbit" />
      <path d="M27.5 13.5 A13 13 0 1 1 13.8 29.5" strokeWidth={2} />
      <path d="M31.5 21 A8 8 0 1 1 24 16" strokeWidth={2} />
      <circle cx="24" cy="24" r="3.5" fill="currentColor" stroke="none" data-anim="pulse" />
      <circle cx="8.3" cy="33" r="2" fill="currentColor" stroke="none" strokeWidth={0} />
    </g>
  ),
  "community-node": (
    <g {...st} strokeWidth={2.5}>
      <path d="M24 6 39.6 15v18L24 42 8.4 33V15L24 6Z" strokeWidth={2} data-anim="orbit" />
      <path d="M24 12v6M32.5 17l-3 5M32.5 31l-3-5M24 36v-6M15.5 31l3-5M15.5 17l3 5" strokeWidth={1.75} />
      <circle cx="24" cy="24" r="2.5" fill="currentColor" stroke="none" strokeWidth={0} />
    </g>
  ),
  "signal-pin": (
    <g {...st} strokeWidth={2.5}>
      <path d="M24 6a13 13 0 0 1 13 13c0 7.5-6.5 14.5-13 23-6.5-8.5-13-15.5-13-23A13 13 0 0 1 24 6Z" strokeWidth={2} data-anim="pulse" />
      <path d="M18.5 20.5h2.5l1.5-3 2 6 1.5-3h2" strokeWidth={1.75} />
    </g>
  ),
  "proof-knot": (
    <g {...st} strokeWidth={2}>
      <path d="M24 9c9 0 12 4.5 12 9s-4 7.5-12 7.5S12 22.5 12 18s3-9 12-9Z" strokeWidth={1.75} />
      <path d="M24 39c-9 0-12-4.5-12-9s4-7.5 12-7.5 12 3 12 7.5-3 9-12 9Z" strokeWidth={1.75} />
      <circle cx="24" cy="24" r="2.5" fill="currentColor" stroke="none" strokeWidth={0} data-anim="pulse" />
    </g>
  ),
  "evidence-orbit": (
    <g {...st} strokeWidth={2.5}>
      <circle cx="24" cy="24" r="11" strokeWidth={2} />
      <ellipse cx="24" cy="24" rx="19" ry="7" strokeWidth={1.75} transform="rotate(-30 24 24)" data-anim="orbit" />
      <circle cx="39.5" cy="14.5" r="2.5" fill="currentColor" stroke="none" strokeWidth={0} data-anim="pulse" />
    </g>
  ),
  "route-arc": (
    <g {...st} strokeWidth={2.5}>
      <path d="M9 36 A 17 17 0 0 1 39 24" strokeWidth={2} data-anim="orbit" />
      <circle cx="9" cy="36" r="3.5" />
      <circle cx="39" cy="24" r="3.5" />
      <circle cx="24" cy="15.5" r="2" fill="currentColor" stroke="none" strokeWidth={0} />
    </g>
  ),
  "action-seal": (
    <g {...st} strokeWidth={2}>
      <path d="M24 7l2.8 3.4 4.3-.6 1 4.2 4 1.8-1.2 4.2 2.6 3.6-3.4 2.8.6 4.3-4.2 1-1.8 4-4.2-1.2L24 37l-3.6-2.6-4.2 1.2-1.8-4-4.2-1 .6-4.3L7.4 24l2.6-3.6-1.2-4.2 4-1.8 1-4.2 4.3.6L24 7Z" strokeWidth={1.75} />
      <path d="m18.5 24 4 4 7-8" strokeWidth={2.5} data-anim="pulse" />
    </g>
  ),
  "human-gate": (
    <g {...st} strokeWidth={2.5}>
      <path d="M12 40V16a12 12 0 0 1 24 0v24" strokeWidth={2} data-anim="pulse" />
      <path d="M12 40h24" strokeWidth={2} />
      <circle cx="24" cy="27" r="4" strokeWidth={2} />
      <path d="M24 31v6" strokeWidth={2} />
    </g>
  ),
  "impact-pulse": (
    <g {...st} strokeWidth={2.5}>
      <circle cx="24" cy="24" r="20" strokeWidth={2} data-anim="orbit" />
      <path d="M12 24h5l2.5-6 3.5 12 2.5-9 2 3H36" strokeWidth={1.75} />
      <circle cx="24" cy="24" r="1" fill="currentColor" stroke="none" strokeWidth={0} />
    </g>
  ),
  "cluster-mesh": (
    <g {...st} strokeWidth={2}>
      <circle cx="24" cy="24" r="4" fill="currentColor" stroke="none" strokeWidth={0} data-anim="pulse" />
      <circle cx="12" cy="14" r="2.5" /><circle cx="36" cy="14" r="2.5" />
      <circle cx="10" cy="32" r="2.5" /><circle cx="38" cy="32" r="2.5" />
      <path d="m14.5 15 5.7 6M33.5 15l-5.7 6M12 29.5l8-3.5M36 29.5l-8-3.5M14 32.5h20M12 14h24" strokeWidth={1.75} opacity={0.7} />
    </g>
  ),
  "echo-ring": (
    <g {...st} strokeWidth={2}>
      <circle cx="21" cy="24" r="14" strokeWidth={2} data-anim="orbit" />
      <circle cx="28" cy="24" r="14" strokeWidth={2} opacity={0.55} />
      <circle cx="24.5" cy="10.7" r="1.8" fill="currentColor" stroke="none" strokeWidth={0} />
      <circle cx="24.5" cy="37.3" r="1.8" fill="currentColor" stroke="none" strokeWidth={0} />
    </g>
  ),
  "resolve-mark": (
    <g {...st} strokeWidth={2.5}>
      <path d="M39 20a15 15 0 1 0 .5 6" strokeWidth={2} />
      <path d="m17 24.5 5 5L33.5 18" strokeWidth={2.5} data-anim="pulse" />
      <circle cx="41" cy="14" r="2" fill="currentColor" stroke="none" strokeWidth={0} />
    </g>
  ),
  "trust-seal": (
    <g {...st} strokeWidth={2.5}>
      <circle cx="24" cy="24" r="18" strokeWidth={2.5} data-anim="orbit" />
      <circle cx="24" cy="24" r="12" strokeWidth={2} />
      <circle cx="24" cy="24" r="2.5" fill="currentColor" stroke="none" strokeWidth={0} data-anim="pulse" />
      <circle cx="24" cy="6" r="1.5" fill="currentColor" stroke="none" strokeWidth={0} />
      <circle cx="24" cy="42" r="1.5" fill="currentColor" stroke="none" strokeWidth={0} />
    </g>
  ),
  "jurisdiction-gate": (
    <g {...st} strokeWidth={2.5}>
      <path d="M8 15V8h7M33 8h7v7M40 33v7h-7M15 40H8v-7" strokeWidth={2.5} />
      <circle cx="24" cy="24" r="9" strokeWidth={2} data-anim="orbit" />
      <circle cx="24" cy="24" r="2.5" fill="currentColor" stroke="none" strokeWidth={0} data-anim="pulse" />
      <path d="M33 24h-4" strokeWidth={1.75} />
    </g>
  ),
  "infra-spine": (
    <g {...st} strokeWidth={2}>
      <path d="M24 6v36" strokeWidth={2.5} data-anim="orbit" />
      <path d="M14 38h20" strokeWidth={2} />
      <path d="M24 18 33.5 12.5M24 30 14.5 24.5" strokeWidth={1.75} />
      <circle cx="24" cy="18" r="2.5" fill="currentColor" stroke="none" strokeWidth={0} data-anim="pulse" />
      <circle cx="24" cy="30" r="2.5" fill="currentColor" stroke="none" strokeWidth={0} />
      <circle cx="34" cy="12.5" r="2.5" />
      <circle cx="14" cy="24.5" r="2.5" />
      <circle cx="24" cy="42" r="2.5" fill="currentColor" stroke="none" strokeWidth={0} />
    </g>
  ),
  "chain-anchor": (
    <g {...st} strokeWidth={2}>
      <circle cx="24" cy="14" r="6" data-anim="orbit" />
      <circle cx="24" cy="24" r="6" strokeWidth={1.75} />
      <path d="M24 30v10" strokeWidth={2.5} data-anim="pulse" />
      <circle cx="24" cy="40" r="2.5" fill="currentColor" stroke="none" strokeWidth={0} />
      <path d="M19 40h10" strokeWidth={1.75} />
    </g>
  ),
  "org-constellation": (
    <g {...st} strokeWidth={2}>
      <path d="M24 6 39.6 15M39.6 15 39.6 33M24 42 8.4 33M8.4 33 8.4 15" strokeWidth={1.75} opacity={0.75} data-anim="orbit" />
      <circle cx="24" cy="24" r="2.5" fill="currentColor" stroke="none" strokeWidth={0} data-anim="pulse" />
      <circle cx="24" cy="6" r="1.5" fill="currentColor" stroke="none" strokeWidth={0} />
      <circle cx="39.6" cy="15" r="1.5" fill="currentColor" stroke="none" strokeWidth={0} />
      <circle cx="39.6" cy="33" r="1.5" fill="currentColor" stroke="none" strokeWidth={0} />
      <circle cx="24" cy="42" r="1.5" fill="currentColor" stroke="none" strokeWidth={0} />
      <circle cx="8.4" cy="33" r="1.5" fill="currentColor" stroke="none" strokeWidth={0} />
      <circle cx="8.4" cy="15" r="1.5" fill="currentColor" stroke="none" strokeWidth={0} />
    </g>
  ),
};

/* ------------------------------ agent glyphs ------------------------------- */

const AGENTS: Record<string, ReactElement> = {
  sera: (
    <g {...st} strokeWidth={2}>
      <circle cx="24" cy="24" r="20" strokeWidth={2} />
      <path d="M10 24h4M14 24l3-7 3 14 3-11 2 4h3" strokeWidth={2.25} transform="translate(3.5 0)" data-anim="pulse" />
    </g>
  ),
  orin: (
    <g {...st} strokeWidth={2}>
      <ellipse cx="24" cy="24" rx="19" ry="11" strokeWidth={2} data-anim="orbit" />
      <ellipse cx="24" cy="24" rx="19" ry="11" strokeWidth={1.75} transform="rotate(45 24 24)" opacity={0.75} />
      <ellipse cx="24" cy="24" rx="19" ry="11" strokeWidth={1.75} transform="rotate(90 24 24)" opacity={0.5} />
      <circle cx="24" cy="24" r="2.5" fill="currentColor" stroke="none" strokeWidth={0} />
    </g>
  ),
  vera: (
    <g {...st} strokeWidth={2}>
      <circle cx="19" cy="24" r="11" strokeWidth={2} />
      <circle cx="29" cy="24" r="11" strokeWidth={2} opacity={0.7} />
      <path d="m20 22 2.5 2.5L28 18" strokeWidth={2.25} data-anim="pulse" />
    </g>
  ),
  juris: (
    <g {...st} strokeWidth={2.5}>
      <path d="M8 16V9h7M33 9h7v7M40 32v7h-7M15 39H8v-7" strokeWidth={2.5} />
      <path d="M24 14v20" strokeWidth={2} data-anim="pulse" />
      <circle cx="24" cy="24" r="3" />
    </g>
  ),
  atlas: (
    <g {...st} strokeWidth={2}>
      <path d="M10 36 20 26l8 4L38 14" strokeWidth={2} data-anim="pulse" />
      <circle cx="10" cy="36" r="3" /><circle cx="20" cy="26" r="2.5" />
      <circle cx="28" cy="30" r="2.5" /><circle cx="38" cy="14" r="3.5" fill="currentColor" stroke="none" strokeWidth={0} />
      <path d="m34 8 6-2-2 6-4-4Z" strokeWidth={1.75} />
    </g>
  ),
  steward: (
    <g {...st} strokeWidth={2}>
      <path d="M24 5a19 19 0 0 1 19 19" strokeWidth={2.5} />
      <path d="M43 29A19 19 0 1 1 14 8.5" strokeWidth={2} opacity={0.6} />
      <circle cx="24" cy="24" r="9" strokeWidth={1.75} strokeDasharray="3.5 3" data-anim="orbit" />
      <circle cx="24" cy="24" r="3" fill="currentColor" stroke="none" strokeWidth={0} />
    </g>
  ),
  vectra: (
    <g {...st} strokeWidth={2}>
      <path d="M12 34v-6M19 34V22M26 34V16M33 34V10" strokeWidth={2.5} data-anim="pulse" />
      <path d="M8 38h32" strokeWidth={2} />
      <path d="M36 8A19 19 0 0 1 12 34" strokeWidth={1.75} opacity={0.55} />
      <circle cx="36" cy="8" r="2.5" fill="currentColor" stroke="none" strokeWidth={0} />
    </g>
  ),
};

export type GlyphId = string;

export interface RelayGlyphProps {
  glyph: GlyphId;
  size?: number;
  className?: string;
  label?: string;
  /** Enables the sanctioned CSS micro-motion (orbit/pulse). */
  animated?: boolean;
}

/** RelayGlyph — proprietary TAVYRA symbol family renderer. */
export function RelayGlyph({ glyph, size = 48, className, label, animated }: RelayGlyphProps): ReactElement {
  const meta = GLYPHS.find((g) => g.id === glyph);
  const art = CORE[glyph] ?? AGENTS[glyph];
  if (!art) return <span aria-hidden style={{ width: size, height: size }} className="inline-block" />;
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      className={animated ? [className, "tvy-glyph-animated"].filter(Boolean).join(" ") : className}
      style={animated ? { ["--glyph-period" as string]: "3.2s" } : undefined}
      role={label ? "img" : "presentation"}
      aria-label={label ?? meta?.label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {art}
    </svg>
  );
}

export const AGENT_GLYPHS = ["sera", "orin", "vera", "juris", "atlas", "steward", "vectra"] as const;
export type AgentGlyphId = (typeof AGENT_GLYPHS)[number];

/** Structured construction data — 3D geometry reference profiles for every glyph. */
export const GLYPH_MORPHOLOGY: Record<string, { rings: readonly number[]; nodes: readonly number[] }> = {
  "relay-core": { rings: [18, 13, 8], nodes: [7, 3] },
  "community-node": { rings: [18, 12], nodes: [5, 3] },
  "signal-pin": { rings: [13], nodes: [3] },
  "proof-knot": { rings: [9], nodes: [3] },
  "evidence-orbit": { rings: [16, 19, 7], nodes: [3] },
  "route-arc": { rings: [18, 17], nodes: [5, 3] },
  "action-seal": { rings: [15], nodes: [5] },
  "human-gate": { rings: [12], nodes: [5] },
  "impact-pulse": { rings: [20], nodes: [5] },
  "cluster-mesh": { rings: [12], nodes: [7, 5, 3] },
  "echo-ring": { rings: [16, 14, 11], nodes: [3, 1.8] },
  "resolve-mark": { rings: [16, 19, 15], nodes: [3] },
  "trust-seal": { rings: [18, 12], nodes: [5, 3] },
  "jurisdiction-gate": { rings: [18, 9], nodes: [5] },
  "infra-spine": { rings: [12], nodes: [5] },
  "chain-anchor": { rings: [6, 9], nodes: [5] },
  "org-constellation": { rings: [18], nodes: [5, 3] },
  sera: { rings: [20], nodes: [3] },
  orin: { rings: [18, 12, 6], nodes: [3] },
  vera: { rings: [11, 9], nodes: [3] },
  juris: { rings: [18], nodes: [5] },
  atlas: { rings: [18], nodes: [5, 3] },
  steward: { rings: [18, 12], nodes: [3] },
  vectra: { rings: [18, 19], nodes: [3] },
};
