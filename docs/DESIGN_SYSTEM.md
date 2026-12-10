# TAVYRA — The Living Relay · Design System Architecture

## What ships in this build

**An original, production-grade design system** implemented as
`packages/tavyra-design-system/` (canonical source) + `src/ds/` (React
implementation) + `src/portal/` (documentation portal and operations demo).

### 1. Token architecture (DTCG)

```
packages/tavyra-design-system/tokens/
├── primitives.json    Tier 1 — raw values (colour ramps, type, space, motion, z, breakpoints)
├── semantic.json      Tier 2 — role catalogue (meaning, never component names)
├── component.json     Tier 3 — component decisions via {ref} aliases
└── themes/            abyss.json · porcelain.json · obsidian.json
```

`scripts/build-tokens.mjs` compiles the canonical JSON into:
- `generated/tokens.css` — CSS custom properties (`:root` + `[data-theme]` scopes)
- `generated/tokens.ts` — typed constants consumed by React and tests
- `docs/CONTRAST_AUDIT.md` — WCAG 2.2 AA audit (84 pairs, all themes)

The audit **fails the build** on any AA violation. All 84 pairs pass.

### 2. Themes

- **ABYSS** — primary dark operating environment.
- **PORCELAIN** — warm light executive/public environment.
- **OBSIDIAN** — high-contrast command mode.

Theme switching: pre-hydration attribute (no flash) → `useSyncExternalStore`
runtime → localStorage persistence. Themes cascade to every surface, chart,
map, shader and glyph (shader colours re-read tokens on theme change).

### 3. Brand identity

`scripts/build-brand.mjs` emits the emblem (computed vector geometry on the
128-unit construction grid — three orbital paths, three gates, relay stem
forming the TAVYRA T, open gate + signal node), lockups, duotone/mono
variants, app icon, favicon (`src/app/icon.svg`) and the construction-grid
document. Logotype outlines come from the licensed Sora file.

### 4. Icon + glyph registries

- 75 original icons across 15 categories (24-grid, 1.75px stroke family).
- 19 Relay glyphs (12 core + 7 agent identities) on the 48-grid construction
  system, animated-capable, 3D-geometry-referenced.

### 5. Motion + haptics

- Token durations (80–560ms) + seven authored easing curves.
- Pattern presets for micro/component/navigation/data/agent/3D.
- `prefers-reduced-motion` + user setting (external stores, no cascading renders).
- Haptics: honest capability probe, six semantic patterns, silent fallback.

### 6. Component library (all original, token-bound)

Primitives (Button, Input, Select, Switch, Checkbox, Badge, Card, Skeleton,
ConfidenceMeter, Progress, Segmented, EmptyState…), overlays (Dialog, Drawer,
Popover, Tooltip, Tabs, original Toast system, Alert, LongAction),
navigation (CommandNavigation, Topbar, WorkspaceSwitcher, ⌘K CommandPalette),
data (MetricCard, DataGrid with sort/density/states, Timeline, ChartPanel with
accessible data tables, SearchPanel), domain (Case, Approval with irreversible
guard, Resolution, WorkOrder, Agent identity/status/trace/task/permissions,
Evidence, Provenance, VerificationReceipt, ChainOfCustody, Comparison,
Connector, WebhookInspector, ChainIdentity, ProofAnchor, MerkleProof,
TransactionTimeline, FinalityIndicator, ProofRelayTimeline), loading
(RelayLoader, EvidenceScan, NetworkSync, GeoTiles, AgentActivation,
ProofConstruction, ChainConfirmation, DataReconciliation, RouteSkeleton,
DelayedShow), errors (11 branded codes, ErrorState, boundaries, offline,
permission-denied).

### 7. The Living Relay 3D engine

Custom Three.js/R3F scene: GLSL terrain-contour globe (value-noise FBM +
graticule + fresnel atmosphere), instanced data nodes (the actual dataset),
flow-shader bezier arcs, device-tier quality controller, WebGL-loss +
context-restoration, reduced-motion static frame, hidden-tab pause, and a
data-grounded static SVG fallback. Never required for essential operations.

### 8. Portal (design-system documentation)

14 internal views (hash-routed): Overview, Foundations, Themes, Colors (live
contrast), Typography, Icons, Glyphs, Motion, 3D, Components, Patterns,
Operations demo (clearly-labelled synthetic workspace), Accessibility,
Asset registry. Includes ⌘K command palette, workspace switcher, and
preference controls.

## Performance notes (audit)

- Three.js + Operations isolated behind `next/dynamic` (`ssr:false`) — the
  initial client bundle stays lean; skeletons preserve layout.
- Instanced meshes for nodes/halos; tube geometries disposed on arc-set change.
- Render loop guards on `document.visibilityState` (hidden tab ⇒ paused).
- Device-tier probe caps pixel ratio and arc count on mobile/software renderers.
- Charts animate once (≤520ms) with `animationDuration` bounds; no continuous loops.
- Skeleton shimmer is CSS-only; RelayPulse loaders are SVG+CSS (no JS timers
  in render paths).
- Fonts self-hosted via `next/font` (swap, preloaded, no CDN round-trip).

## Quality gates

```
node scripts/build-tokens.mjs   # tokens + CSS/TS emission + WCAG audit (fail on AA violation)
node scripts/build-brand.mjs    # brand geometry emission (idempotent)
bunx vitest run                 # 14 tests: consistency, refs, contrast, registries
bun run lint                    # eslint (0 errors)
```
