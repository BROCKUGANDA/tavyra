/**
 * TAVYRA RelayGlyph ICON SYSTEM — original SVG icon library.
 *
 * CONSTRUCTION RULES (non-negotiable for new icons):
 *  · 24×24 viewBox grid; primary 1.75px stroke; round caps + joins.
 *  · Geometric primitives first (circle, line, rect, arc); fills only for
 *    deliberate optical anchors (dots, needles).
 *  · Pixel-snapped on the half-unit grid; optical corrections over pure math.
 *  · currentColor only — colour is a token decision, never baked in.
 *  · No emoji, no third-party icon paths, no mixed stroke families.
 *  · Sizes: 14/16/18/20/24/28/32/48 rendered from the single master grid;
 *    16px and below thicken to 2px stroke to preserve legibility.
 *  · Every icon: stable id, semantic category, accessible label.
 */
import type { ReactElement } from "react";

export type IconCategory =
  | "navigation" | "agents" | "communications" | "evidence" | "geographic"
  | "jurisdiction" | "operations" | "security" | "governance" | "integrations"
  | "blockchain" | "analytics" | "notifications" | "system" | "accessibility";

export interface IconMeta {
  id: string;
  category: IconCategory;
  label: string;
  keywords?: string[];
}

const s = { fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round" } as const;
const fill = { fill: "currentColor" } as const;

/** Hand-authored master paths, keyed by stable identifier. */
const PATHS: Record<string, ReactElement> = {
  /* ------------------------------ navigation ------------------------------ */
  "nav-compass": (
    <g {...s}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M15.2 8.8 13.4 13.4 8.8 15.2 10.6 10.6 Z" strokeWidth={1.5} />
      <circle cx="12" cy="12" r="0.5" {...fill} stroke="none" />
    </g>
  ),
  "nav-route": (
    <g {...s}>
      <circle cx="5" cy="19" r="2" />
      <circle cx="19" cy="5" r="2" />
      <path d="M7 19h6.5a3.5 3.5 0 0 0 0-7H9A3.5 3.5 0 0 1 9 5h8" />
      <path d="m14.5 2.5 2.5 2.5-2.5 2.5" strokeWidth={1.5} />
    </g>
  ),
  "nav-map": (
    <g {...s}>
      <path d="M9 4.5 3.5 6.5v13L9 17.5l6 2 5.5-2v-13L15 6.5l-6-2Z" />
      <path d="M9 4.5v13M15 6.5v13" strokeWidth={1.5} />
    </g>
  ),
  "nav-layers": (
    <g {...s}>
      <path d="M12 3.5 3.5 8l8.5 4.5L20.5 8 12 3.5Z" />
      <path d="m3.5 12.5 8.5 4.5 8.5-4.5" />
      <path d="m3.5 16.5 8.5 4.5 8.5-4.5" strokeWidth={1.5} />
    </g>
  ),
  "nav-grid": (
    <g {...s} strokeWidth={1.5}>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </g>
  ),
  "nav-crosshair": (
    <g {...s} strokeWidth={1.5}>
      <circle cx="12" cy="12" r="6.5" />
      <path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" />
      <circle cx="12" cy="12" r="1" {...fill} stroke="none" />
    </g>
  ),
  "nav-pin": (
    <g {...s}>
      <path d="M12 21s6.5-5.7 6.5-10.5a6.5 6.5 0 1 0-13 0C5.5 15.3 12 21 12 21Z" />
      <circle cx="12" cy="10.5" r="2" strokeWidth={1.5} />
    </g>
  ),

  /* -------------------------------- agents -------------------------------- */
  "agent-core": (
    <g {...s}>
      <circle cx="12" cy="12" r="3" />
      <circle cx="12" cy="3.5" r="1.4" strokeWidth={1.5} />
      <circle cx="19.5" cy="16.5" r="1.4" strokeWidth={1.5} />
      <circle cx="4.5" cy="16.5" r="1.4" strokeWidth={1.5} />
      <path d="M12 5v4M17.8 15.5 14.6 13.7M6.2 15.5l3.2-1.8" strokeWidth={1.5} />
    </g>
  ),
  "agent-waveform": (
    <g {...s}>
      <path d="M3 12h2l2-6 3 12 2.5-8 1.5 5h7" strokeWidth={1.6} />
    </g>
  ),
  "agent-lens": (
    <g {...s}>
      <circle cx="12" cy="12" r="8.5" strokeWidth={1.5} />
      <ellipse cx="12" cy="12" rx="4.5" ry="8.5" strokeWidth={1.2} />
      <circle cx="12" cy="12" r="2" />
    </g>
  ),
  "agent-graph": (
    <g {...s} strokeWidth={1.5}>
      <circle cx="6" cy="6.5" r="2.2" />
      <circle cx="18" cy="9" r="2.2" />
      <circle cx="12" cy="18" r="2.2" />
      <path d="m8 7.3 7.8 1.2M16.6 10.8 13.4 16M9.8 8.4l1.4 7.4" strokeWidth={1.2} />
    </g>
  ),
  "agent-processing": (
    <g {...s}>
      <circle cx="12" cy="12" r="8.5" strokeWidth={1.5} strokeDasharray="3.2 2.6" />
      <path d="m10 8.5 5.5 3.5L10 15.5v-7Z" strokeWidth={1.5} />
    </g>
  ),

  /* ----------------------------- communications ---------------------------- */
  "comm-tower": (
    <g {...s}>
      <path d="m12 9-3.5 11h7L12 9Z" strokeWidth={1.5} />
      <circle cx="12" cy="7" r="1.6" />
      <path d="M7.5 4.5a7 7 0 0 1 9 0M5 7.5a10.5 10.5 0 0 1 14 0" strokeWidth={1.5} />
    </g>
  ),
  "comm-message": (
    <g {...s}>
      <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4H6.5A2.5 2.5 0 0 1 4 13.5v-7Z" />
      <path d="M8 9h8M8 12h5" strokeWidth={1.5} />
    </g>
  ),
  "comm-broadcast": (
    <g {...s}>
      <circle cx="12" cy="12" r="1.8" {...fill} stroke="none" />
      <path d="M8.2 8.2a5.4 5.4 0 0 0 0 7.6M15.8 8.2a5.4 5.4 0 0 1 0 7.6" strokeWidth={1.5} />
      <path d="M5.5 5.5a9.2 9.2 0 0 0 0 13M18.5 5.5a9.2 9.2 0 0 1 0 13" strokeWidth={1.5} />
    </g>
  ),
  "comm-mail": (
    <g {...s}>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
      <path d="m4.5 7.5 7.5 6 7.5-6" strokeWidth={1.5} />
    </g>
  ),
  "comm-relay-link": (
    <g {...s}>
      <circle cx="6.5" cy="12" r="3" />
      <circle cx="17.5" cy="12" r="3" />
      <path d="M9.5 12h5" strokeWidth={1.5} />
      <circle cx="6.5" cy="12" r="0.5" {...fill} stroke="none" />
      <circle cx="17.5" cy="12" r="0.5" {...fill} stroke="none" />
    </g>
  ),

  /* ------------------------------- evidence -------------------------------- */
  "evidence-document": (
    <g {...s}>
      <path d="M6 3.5h8L19 8.5v12H6v-17Z" />
      <path d="M14 3.5v5h5M9 12.5h6M9 15.5h6" strokeWidth={1.5} />
    </g>
  ),
  "evidence-camera": (
    <g {...s}>
      <path d="M4.5 8.5A1.5 1.5 0 0 1 6 7h2l1.5-2h5L16 7h2a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 18 19H6a1.5 1.5 0 0 1-1.5-1.5v-9Z" />
      <circle cx="12" cy="12.5" r="3.5" strokeWidth={1.5} />
    </g>
  ),
  "evidence-fingerprint": (
    <g {...s} strokeWidth={1.5}>
      <path d="M12 4.5a7.5 7.5 0 0 1 7.5 7.5c0 2.4-.4 4.5-1.2 6.5" />
      <path d="M4.8 8.5A7.5 7.5 0 0 1 8 5.3" />
      <path d="M5 12a7 7 0 0 1 2-4.9" />
      <path d="M12 8a4 4 0 0 1 4 4c0 2.2-.4 4.3-1.2 6.2" />
      <path d="M8.3 14.5A4 4 0 0 1 8 12c0-1.6.5-2.8 1.6-3.4" />
      <path d="M12 11.5c.8 0 1.5.7 1.5 1.5 0 2.3-.6 4.5-1.6 6" strokeWidth={1.2} />
    </g>
  ),
  "evidence-scan": (
    <g {...s}>
      <path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" strokeWidth={1.5} />
      <path d="M4 12h16" strokeWidth={2} />
    </g>
  ),
  "evidence-seal": (
    <g {...s}>
      <path d="m12 3.5 1.7 1.4 2.2-.2.8 2 2 1-.4 2.1 1.3 1.7-1.3 1.7.4 2.1-2 1-.8 2-2.2-.2L12 20.5l-1.7-1.4-2.2.2-.8-2-2-1 .4-2.1L4.4 12.5l1.3-1.7-.4-2.1 2-1 .8-2 2.2.2L12 3.5Z" strokeWidth={1.5} />
      <path d="m9.5 12.5 1.8 1.8 3.4-3.6" />
    </g>
  ),
  "evidence-chain": (
    <g {...s}>
      <path d="M9 15 15 9" strokeWidth={1.6} />
      <path d="M10.5 6.5 12 5a3.2 3.2 0 0 1 4.5 4.5L15 11" strokeWidth={1.6} />
      <path d="M13.5 17.5 12 19a3.2 3.2 0 0 1-4.5-4.5L9 13" strokeWidth={1.6} />
    </g>
  ),

  /* ------------------------------ geographic ------------------------------- */
  "geo-globe": (
    <g {...s}>
      <circle cx="12" cy="12" r="8.5" />
      <ellipse cx="12" cy="12" rx="3.8" ry="8.5" strokeWidth={1.4} />
      <path d="M3.5 12h17M4.8 7h14.4M4.8 17h14.4" strokeWidth={1.4} />
    </g>
  ),
  "geo-terrain": (
    <g {...s}>
      <path d="m3 18 5-9 3.5 6L15 8l6 10H3Z" strokeWidth={1.6} />
      <path d="m14.6 9.8 1-1.8 1 1.8" strokeWidth={1.4} />
    </g>
  ),
  "geo-pin-signal": (
    <g {...s}>
      <path d="M12 20.5s5.5-5 5.5-9.3A5.5 5.5 0 1 0 6.5 11.2c0 4.3 5.5 9.3 5.5 9.3Z" />
      <path d="M9.5 11.5a2.5 2.5 0 0 1 5 0" strokeWidth={1.5} />
      <circle cx="12" cy="11.5" r="0.8" {...fill} stroke="none" />
    </g>
  ),
  "geo-polygon": (
    <g {...s} strokeWidth={1.5}>
      <path d="m12 4 7 4.8-2.4 8H7.4L5 8.8 12 4Z" />
      <circle cx="12" cy="4" r="1.3" {...fill} stroke="none" />
      <circle cx="19" cy="8.8" r="1.3" {...fill} stroke="none" />
      <circle cx="16.6" cy="16.8" r="1.3" {...fill} stroke="none" />
      <circle cx="7.4" cy="16.8" r="1.3" {...fill} stroke="none" />
      <circle cx="5" cy="8.8" r="1.3" {...fill} stroke="none" />
    </g>
  ),
  "geo-satellite": (
    <g {...s}>
      <path d="M5 15a7 7 0 0 1 9.8-9.8L5 15Z" strokeWidth={1.5} />
      <path d="m14.8 5.2 3.4 3.4" strokeWidth={1.5} />
      <path d="M17.5 14.5a4.5 4.5 0 0 1-3 3M19.5 17a7.5 7.5 0 0 1-2.5 2.5" strokeWidth={1.4} />
      <circle cx="7.5" cy="12.5" r="1.6" />
    </g>
  ),

  /* ------------------------------ jurisdiction ----------------------------- */
  "juris-boundary": (
    <g {...s} strokeWidth={1.5}>
      <path d="M7 4.5h10a2.5 2.5 0 0 1 2.5 2.5v10A2.5 2.5 0 0 1 17 19.5H7A2.5 2.5 0 0 1 4.5 17V7A2.5 2.5 0 0 1 7 4.5Z" strokeDasharray="3.4 2.4" />
      <path d="M12 8v8M9.5 12h5" />
    </g>
  ),
  "juris-scale": (
    <g {...s} strokeWidth={1.5}>
      <path d="M12 4v15M8 19.5h8" />
      <path d="M5 7h14" />
      <path d="m5 7-2.4 5a2.9 2.9 0 0 0 4.8 0L5 7ZM19 7l-2.4 5a2.9 2.9 0 0 0 4.8 0L19 7Z" strokeWidth={1.4} />
      <circle cx="12" cy="4" r="1.2" {...fill} stroke="none" />
    </g>
  ),
  "juris-district": (
    <g {...s} strokeWidth={1.5}>
      <path d="M4.5 5.5 10 4l4.5 1.5L19 4v6l-4.5 1.5L10 10l-5.5 1.5v-6Z" />
      <path d="M10 10v9.5M14.5 11.5V19.5" strokeWidth={1.3} />
    </g>
  ),
  "juris-directory": (
    <g {...s} strokeWidth={1.5}>
      <path d="M5.5 20V8L12 4.5 18.5 8v12" />
      <path d="M4 20h16" />
      <path d="M9.5 20v-4.5h5V20M9 11h1.5M14.5 11H16M9 14h1.5M14.5 14H16" strokeWidth={1.3} />
    </g>
  ),

  /* ------------------------------- operations ------------------------------ */
  "ops-clipboard": (
    <g {...s}>
      <rect x="5.5" y="4.5" width="13" height="16" rx="2" />
      <path d="M9 4.5a3 3 0 0 1 6 0" strokeWidth={1.5} />
      <path d="m9 13 2.2 2.2 4-4.2" strokeWidth={1.6} />
    </g>
  ),
  "ops-work-order": (
    <g {...s}>
      <rect x="4.5" y="4" width="15" height="16" rx="2" />
      <path d="M8 9h8M8 12.5h8M8 16h4.5" strokeWidth={1.5} />
      <circle cx="16.5" cy="16.5" r="3.5" fill="var(--tvy-color-surface-panel)" stroke="currentColor" strokeWidth={1.4} />
      <path d="m18.7 18.7 1.8 1.8" strokeWidth={1.4} />
    </g>
  ),
  "ops-task-checks": (
    <g {...s} strokeWidth={1.5}>
      <path d="m4 6.5 1.5 1.5L8 5.5M4 12.5 5.5 14 8 11.5M4 18.5l1.5 1.5 2.5-2.5" />
      <path d="M11 6.5h9M11 12.5h9M11 18.5h9" />
    </g>
  ),
  "ops-progress": (
    <g {...s}>
      <circle cx="12" cy="12" r="8.5" strokeWidth={1.5} strokeDasharray="14 40" strokeDashoffset="4" />
      <path d="m10 8.5 5.5 3.5L10 15.5v-7Z" strokeWidth={1.5} />
    </g>
  ),
  "ops-handoff": (
    <g {...s} strokeWidth={1.5}>
      <path d="M7.5 8H20l-2.5-2.5M20 8l-2.5 2.5" />
      <path d="M16.5 16H4l2.5-2.5M4 16l2.5 2.5" />
    </g>
  ),

  /* -------------------------------- security ------------------------------- */
  "sec-shield": (
    <g {...s}>
      <path d="M12 3.5 18.5 6v5.4c0 4.3-2.8 7.4-6.5 9.1-3.7-1.7-6.5-4.8-6.5-9.1V6L12 3.5Z" strokeWidth={1.6} />
    </g>
  ),
  "sec-shield-check": (
    <g {...s}>
      <path d="M12 3.5 18.5 6v5.4c0 4.3-2.8 7.4-6.5 9.1-3.7-1.7-6.5-4.8-6.5-9.1V6L12 3.5Z" strokeWidth={1.6} />
      <path d="m9 11.8 2.2 2.2 3.8-4" strokeWidth={1.6} />
    </g>
  ),
  "sec-lock": (
    <g {...s}>
      <rect x="5.5" y="10.5" width="13" height="9.5" rx="2" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" strokeWidth={1.5} />
      <circle cx="12" cy="15" r="1.4" {...fill} stroke="none" />
    </g>
  ),
  "sec-key": (
    <g {...s}>
      <circle cx="8" cy="8" r="3.5" />
      <path d="m10.5 10.5 8 8M15.5 15.5l2 2M13.5 17.5l2 2" strokeWidth={1.6} />
    </g>
  ),
  "sec-eye-scan": (
    <g {...s}>
      <path d="M3.5 12S6.5 6.5 12 6.5 20.5 12 20.5 12 17.5 17.5 12 17.5 3.5 12 3.5 12Z" strokeWidth={1.5} />
      <circle cx="12" cy="12" r="2.5" />
    </g>
  ),

  /* ------------------------------- governance ------------------------------ */
  "gov-policy": (
    <g {...s}>
      <path d="M6 3.5h8L19 8.5v12H6v-17Z" />
      <circle cx="12" cy="12.5" r="2.5" strokeWidth={1.5} />
      <path d="M12 15v3.5l1.8-1.2" strokeWidth={1.4} />
    </g>
  ),
  "gov-hierarchy": (
    <g {...s} strokeWidth={1.5}>
      <rect x="9.5" y="4" width="5" height="4" rx="1" />
      <rect x="3.5" y="15.5" width="5" height="4" rx="1" />
      <rect x="15.5" y="15.5" width="5" height="4" rx="1" />
      <path d="M12 8v3.5M6 15.5v-2a1.5 1.5 0 0 1 1.5-1.5h9A1.5 1.5 0 0 1 18 13.5v2" />
    </g>
  ),
  "gov-audit": (
    <g {...s} strokeWidth={1.5}>
      <path d="M4.5 5.5h9M4.5 9.5h6M4.5 13.5h9M4.5 17.5h4" />
      <circle cx="15.5" cy="14.5" r="3.5" />
      <path d="m18 17 2.5 2.5" />
    </g>
  ),
  "gov-approval": (
    <g {...s}>
      <path d="M7 4.5h10M5.5 8h13" strokeWidth={1.5} />
      <path d="M9.5 11.5h5a1.5 1.5 0 0 1 1.5 1.5l-1 7.5h-6l-1-7.5a1.5 1.5 0 0 1 1.5-1.5Z" strokeWidth={1.5} />
      <path d="m10.5 15.5 1.5 1.5 2.5-2.7" strokeWidth={1.5} />
    </g>
  ),

  /* ------------------------------ integrations ----------------------------- */
  "int-plug": (
    <g {...s}>
      <path d="M9 3.5V8M15 3.5V8" strokeWidth={1.6} />
      <path d="M7 8h10v3.5a5 5 0 0 1-5 5 5 5 0 0 1-5-5V8Z" />
      <path d="M12 16.5v4" strokeWidth={1.6} />
    </g>
  ),
  "int-webhook": (
    <g {...s} strokeWidth={1.5}>
      <circle cx="6" cy="17" r="2.8" />
      <circle cx="18" cy="17" r="2.8" />
      <circle cx="12" cy="7" r="2.8" />
      <path d="M10.8 9.4 7.3 14.6M13.2 9.4l3.5 5.2M8.8 17h6.4" strokeWidth={1.3} />
    </g>
  ),
  "int-api": (
    <g {...s} strokeWidth={1.6}>
      <path d="m8.5 7.5-5 4.5 5 4.5M15.5 7.5l5 4.5-5 4.5" />
      <path d="m13.2 5-2.4 14" strokeWidth={1.4} />
    </g>
  ),
  "int-sync": (
    <g {...s} strokeWidth={1.5}>
      <path d="M4.5 10a7.5 7.5 0 0 1 12.8-3.2L19.5 9" />
      <path d="M19.5 14a7.5 7.5 0 0 1-12.8 3.2L4.5 15" />
      <path d="M19.5 5.5V9h-3.5M4.5 18.5V15H8" />
    </g>
  ),
  "int-database": (
    <g {...s} strokeWidth={1.5}>
      <ellipse cx="12" cy="6" rx="7.5" ry="2.8" />
      <path d="M4.5 6v12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V6" />
      <path d="M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8" strokeWidth={1.3} />
    </g>
  ),

  /* ------------------------------- blockchain ------------------------------ */
  "chain-block": (
    <g {...s} strokeWidth={1.5}>
      <path d="M12 3 19.5 7v10L12 21 4.5 17V7L12 3Z" />
      <path d="M4.5 7 12 11l7.5-4M12 11v10" strokeWidth={1.3} />
    </g>
  ),
  "chain-link-blocks": (
    <g {...s} strokeWidth={1.5}>
      <rect x="3.5" y="9" width="7" height="6" rx="1.5" />
      <rect x="13.5" y="9" width="7" height="6" rx="1.5" />
      <path d="M10.5 12h3" strokeWidth={1.7} />
    </g>
  ),
  "chain-merkle": (
    <g {...s} strokeWidth={1.5}>
      <circle cx="12" cy="5.5" r="2" />
      <circle cx="6.5" cy="12.5" r="2" />
      <circle cx="17.5" cy="12.5" r="2" />
      <circle cx="9.5" cy="19" r="2" />
      <circle cx="14.5" cy="19" r="2" />
      <path d="m11 7.2 3.5 3.6M7.8 10.8 11 7.2M7.4 14.3l1.5 2.9M16.6 14.3l-1.5 2.9M11.3 19h1.4" strokeWidth={1.2} />
    </g>
  ),
  "chain-hash": (
    <g {...s} strokeWidth={1.5}>
      <path d="M9.5 4.5 8 19.5M16 4.5l-1.5 15M4.5 9h15M4 15h15" />
    </g>
  ),
  "chain-confirm": (
    <g {...s} strokeWidth={1.5}>
      <rect x="4.5" y="4.5" width="9" height="9" rx="1.5" />
      <circle cx="16.5" cy="16.5" r="4" />
      <path d="m14.9 16.6 1.2 1.2 2-2.3" strokeWidth={1.4} />
      <path d="M13.5 9h6M9 19.5H6a1.5 1.5 0 0 1-1.5-1.5" strokeWidth={1.3} strokeDasharray="2.4 2" />
    </g>
  ),

  /* -------------------------------- analytics ------------------------------ */
  "ana-line": (
    <g {...s} strokeWidth={1.5}>
      <path d="M4 4.5v15h16" />
      <path d="m7 14.5 3.5-4 3 2.5 5-6" strokeWidth={1.7} />
    </g>
  ),
  "ana-bars": (
    <g {...s}>
      <path d="M5.5 19.5v-6M10.5 19.5V8M15.5 19.5v-9M20.5 19.5V5" strokeWidth={2} strokeLinecap="round" />
    </g>
  ),
  "ana-trend": (
    <g {...s} strokeWidth={1.6}>
      <path d="m3.5 17 5-5.5 3.5 3L19 8" />
      <path d="M14.5 7.5H19V12" />
    </g>
  ),
  "ana-donut": (
    <g {...s}>
      <circle cx="12" cy="12" r="8" strokeWidth={1.5} strokeDasharray="30 21" transform="rotate(-90 12 12)" />
      <circle cx="12" cy="12" r="8" strokeWidth={1.5} strokeDasharray="12 39" strokeDashoffset="-30" transform="rotate(-90 12 12)" opacity={0.55} />
    </g>
  ),
  "ana-pulse": (
    <g {...s}>
      <path d="M3 12h3.5l2-5.5 3 11 2.5-8 1.5 2.5H21" strokeWidth={1.7} />
    </g>
  ),

  /* ------------------------------ notifications ---------------------------- */
  "note-bell": (
    <g {...s}>
      <path d="M12 4a5.5 5.5 0 0 1 5.5 5.5c0 3 .8 4.6 1.8 5.8.5.6.1 1.7-.8 1.7h-13c-.9 0-1.3-1.1-.8-1.7 1-1.2 1.8-2.8 1.8-5.8A5.5 5.5 0 0 1 12 4Z" strokeWidth={1.6} />
      <path d="M10 20a2.2 2.2 0 0 0 4 0" strokeWidth={1.5} />
    </g>
  ),
  "note-bell-off": (
    <g {...s}>
      <path d="M8.2 6.4A5.5 5.5 0 0 1 17.5 9.5c0 3 .8 4.6 1.8 5.8.3.4.3.9.1 1.2" strokeWidth={1.6} />
      <path d="M6.5 9.5c0 3-.8 4.6-1.8 5.8-.5.6-.1 1.7.8 1.7h10" strokeWidth={1.6} />
      <path d="M10 20a2.2 2.2 0 0 0 4 0" strokeWidth={1.5} />
      <path d="m4 4 16 16" strokeWidth={1.7} />
    </g>
  ),
  "note-inbox": (
    <g {...s} strokeWidth={1.5}>
      <path d="M4.5 13.5 7 5.5h10l2.5 8v4a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5v-4Z" />
      <path d="M4.5 13.5H9a3 3 0 0 0 6 0h4.5" />
    </g>
  ),
  "note-alert": (
    <g {...s}>
      <path d="M12 4 21 19.5H3L12 4Z" strokeWidth={1.6} />
      <path d="M12 10v4.5" strokeWidth={1.8} />
      <circle cx="12" cy="17" r="0.9" {...fill} stroke="none" />
    </g>
  ),

  /* ------------------------------ system state ----------------------------- */
  "sys-dot-ok": (
    <g>
      <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth={1.5} opacity={0.45} />
      <circle cx="12" cy="12" r="4.5" fill="currentColor" stroke="none" />
    </g>
  ),
  "sys-dot-warn": (
    <g {...s} strokeWidth={1.5}>
      <path d="M12 4.5 20.5 19h-17L12 4.5Z" />
      <path d="M12 10v4" strokeWidth={1.8} />
      <circle cx="12" cy="16.6" r="0.8" {...fill} stroke="none" />
    </g>
  ),
  "sys-dot-crit": (
    <g {...s} strokeWidth={1.5}>
      <path d="M8.2 4h7.6L20 8.2v7.6L15.8 20H8.2L4 15.8V8.2L8.2 4Z" />
      <path d="M12 8v5" strokeWidth={1.8} />
      <circle cx="12" cy="15.8" r="0.8" {...fill} stroke="none" />
    </g>
  ),
  "sys-dot-info": (
    <g {...s} strokeWidth={1.5}>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 11v5" strokeWidth={1.8} />
      <circle cx="12" cy="8" r="1" {...fill} stroke="none" />
    </g>
  ),
  "sys-pause": (
    <g {...s}>
      <circle cx="12" cy="12" r="8" strokeWidth={1.5} />
      <path d="M10 9v6M14 9v6" strokeWidth={1.8} />
    </g>
  ),

  /* ------------------------------ accessibility ---------------------------- */
  "a11y-contrast": (
    <g {...s} strokeWidth={1.5}>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 4a8 8 0 0 1 0 16Z" {...fill} stroke="none" />
    </g>
  ),
  "a11y-focus": (
    <g {...s} strokeWidth={1.5}>
      <circle cx="12" cy="12" r="3" />
      <circle cx="12" cy="12" r="7.5" strokeDasharray="2.8 2.6" strokeWidth={1.3} />
    </g>
  ),
  "a11y-motion": (
    <g {...s} strokeWidth={1.5}>
      <path d="M3.5 12c2-4.5 4-4.5 6 0s4 4.5 6 0 3-3.5 5-.5" />
      <path d="m5 19 14-14" strokeWidth={1.7} />
    </g>
  ),
  "a11y-caption": (
    <g {...s} strokeWidth={1.5}>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
      <path d="M10.5 10a2.2 2.2 0 1 0 0 4c.9 0 1.6-.5 2-1M16.5 10a2.2 2.2 0 1 0 0 4c.9 0 1.6-.5 2-1" strokeWidth={1.3} transform="translate(-1.5 0)" />
    </g>
  ),
  "a11y-keyboard": (
    <g {...s} strokeWidth={1.5}>
      <rect x="3" y="7" width="18" height="10" rx="2" />
      <path d="M6.5 10.5h.01M9.5 10.5h.01M12.5 10.5h.01M15.5 10.5h.01M18 10.5h-.01M6.5 13.5h.01M18 13.5h-.01M9 13.5h6" strokeWidth={1.8} strokeLinecap="round" />
    </g>
  ),

  /* --------------------------------- system -------------------------------- */
  "sys-close": (
    <g {...s}>
      <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" />
    </g>
  ),
};

export const ICONS: Record<string, IconMeta> = Object.fromEntries(
  Object.keys(PATHS).map((id) => {
    const m = id.split("-");
    const category = {
      nav: "navigation", agent: "agents", comm: "communications", evidence: "evidence",
      geo: "geographic", juris: "jurisdiction", ops: "operations", sec: "security",
      gov: "governance", int: "integrations", chain: "blockchain", ana: "analytics",
      note: "notifications", sys: "system", a11y: "accessibility",
    }[m[0]] as IconCategory;
    return [id, { id, category, label: id.split("-").slice(1).join(" ").replace(/\b\w/g, (c) => c.toUpperCase()) }];
  })
);

export const ICON_CATEGORIES: IconCategory[] = [
  "navigation", "agents", "communications", "evidence", "geographic", "jurisdiction",
  "operations", "security", "governance", "integrations", "blockchain", "analytics",
  "notifications", "system", "accessibility",
];

export const ICON_SIZES = [16, 20, 24, 32, 48] as const;
export type IconSize = (typeof ICON_SIZES)[number];

export interface TavyraIconProps {
  name: string;
  size?: number;
  className?: string;
  /** Accessible label; omit for decorative icons. */
  label?: string;
  strokeWidth?: number;
}

/**
 * TavyraIcon — the ONLY sanctioned way to render system icons.
 * Icons inherit currentColor; optical stroke compensation is automatic.
 */
export function TavyraIcon({ name, size = 24, className, label, strokeWidth }: TavyraIconProps): ReactElement {
  const paths = PATHS[name];
  if (!paths) return <span aria-hidden className="inline-block" style={{ width: size, height: size }} />;
  const sw = strokeWidth ?? (size <= 16 ? 2 : 1.75);
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      role={label ? "img" : "presentation"}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {paths}
      </g>
    </svg>
  );
}

export const ICON_COUNT = Object.keys(PATHS).length;
