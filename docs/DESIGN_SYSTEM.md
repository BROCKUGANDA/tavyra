# TAVYRA — The Living Relay · Design System Architecture

## What ships in this build

**An original, production-grade design system** centralized in
`packages/tavyra-design-system/` (canonical source) with the App Router portal
in `src/portal/` and `src/app/`. `src/ds/` no longer exists; application code
imports from `@tavyra/<subpath>`.

### 1. Canonical package layout

```
packages/tavyra-design-system/
├── foundations/        rule-bearing docs: colors, typography, spacing, sizing, radii,
│                       shadows, borders, motion, elevation, breakpoints
├── tokens/             primitives.json · semantic.json (role catalogue) · component.json
│                       · themes/{abyss,porcelain,obsidian}.json — DTCG leaves
├── typography/         typographic identity specification
├── brand/              emblem geometry, lockups, symbol/compact/app-icon variants, usage.json
├── icons/              76 original icons across 15 semantic categories (24-grid, 1.75px family)
├── glyphs/             24 Relay Glyphs (17 core + 7 agent) on the 48-grid + GLYPH_MORPHOLOGY
├── illustrations/      authored token-driven SVG geometry (signal-route hero diagram)
├── textures/           token-driven materials.css + gradients.css
├── shaders/            authored GLSL: terrain.ts · flow.ts · atmosphere.ts
├── 3d/                 Living Relay engine, contracts.ts, geometry.ts, geometry worker, static fallback
├── motion/             token-derived motion engine, presets, keyframes.css, RELAY_MOTION
├── haptics/            six semantic haptic patterns with honest capability probe
├── theme/              theme + motion + haptic preference runtime
├── components/         primitives, overlays, navigation, data, domain
├── patterns/           loading, errors, gating, boundaries
├── layouts/            ViewFrame, Sidebar, MobileNavigation, dedicated mobile surfaces
├── charts/             ChartPanel + chart palette helpers
├── maps/               equirectangular projection + map palette contract
├── accessibility/      SkipLink, LiveRegion, accessibility contract notes
├── documentation/      contracts.ts registry + docs index
├── generated/          generated tokens.css + tokens.ts (never edit by hand)
├── brand/              brand source SVGs + TTF + usage.json
└── tests/              Vitest quality gates (tokens, contrast, icons/glyphs, motion, haptics, 3D, components, docs)
```

### 2. Token architecture (DTCG)

`tokens/primitives.json` carries raw values with `$type` + `$value`;
`tokens/component.json` and `tokens/themes/*.json` use DTCG `$value` leaves
(theme leaves also carry `$type`). `tokens/semantic.json` is the role
catalogue (meaning descriptions, no values). `scripts/build-tokens.mjs`
compiles the canonical JSON into:

- `generated/tokens.css` — CSS custom properties (`:root` + `[data-theme]` scopes)
- `generated/tokens.ts` — typed constants consumed by React, the motion engine and tests
- `docs/CONTRAST_AUDIT.md` — WCAG 2.2 AA audit across all three themes:
  text/status roles × five surfaces (≥4.5:1), quiet status pairs (≥4.5:1),
  signals/chart series/action/focus × five surfaces (≥3.0:1), and the
  interactive border boundary. **The audit fails the build on any violation.**

Theme metadata (viewport theme-color, `meta[name=theme-color]`) is read from
the generated `THEMES` constants — no hex literals in the theme runtime or root
layout.

### 3. Themes

- **ABYSS** — primary dark operating environment.
- **PORCELAIN** — warm light executive/public environment (signal/chart tokens
  stepped to meet non-text contrast on the sunken surface).
- **OBSIDIAN** — high-contrast command mode.

Theme switching: pre-hydration attribute (no flash) → `useSyncExternalStore`
runtime → localStorage persistence. Themes cascade to every surface, chart,
map, shader and glyph (shader colours re-read tokens on theme change).

### 4. Brand, icons, glyphs, materials

- `scripts/build-brand.mjs` emits the emblem on the 128-unit construction grid,
  logotypes/lockups, mono + duotone variants, app icon and favicon. Usage rules
  (clear space, minimum sizes, incorrect-use examples) live in `brand/usage.json`
  and the `/design-system/glyphs` brand section.
- 76 original icons (15 categories) render from one 24-grid master with optical
  stroke compensation (2px at ≤16px, 1.75px otherwise) and `currentColor`.
- 24 Relay Glyphs (17 core + 7 agent identities) document meaning + construction,
  expose `GLYPH_MORPHOLOGY` for 3D geometry references, and animate via
  `data-anim` hooks gated by the motion preference.
- Materials and gradient utilities live in `textures/` and are token-driven CSS.

### 5. Motion + haptics

- Durations and easing curves in `motion/index.ts` are **derived from generated
  token values** (`PRIMITIVES["motion-duration-*"]`, `"motion-easing-*"`).
- Presets cover micro (button press, hover, toggle, focus, tooltip), component
  (panel, modal, drawer, accordion, menu, tabs, toast, command palette,
  contextual panel), navigation (route, workspace shift), data (counter, graph,
  progress, live event, list arrival), agent (activation, stage advance, tool
  execution, approval gate, completion, failure) and 3D (globe rotation, node
  focus, camera move, network expand, topographic shift). Every preset takes
  `enabled` and yields zero duration when motion is disabled.
- `motion/keyframes.css` holds authored keyframes, glyph animation and
  reduced-motion safety. `prefers-reduced-motion` and the user setting are both
  honoured.
- Haptics: six semantic patterns, honest capability probe, silent fallback;
  haptics never encode required information.

### 6. Component library

Navigation: CommandNavigation, Sidebar, Topbar, WorkspaceSwitcher, Breadcrumbs,
ContextualNavigation. Data: DataGrid (with responsive card mode), EvidenceTable,
Timeline, MetricCard, ChartPanel, FilterBuilder, SearchPanel. Operations:
CaseCard, CaseWorkspace, AssignmentPanel, ActionApprovalPanel, ResolutionCard,
WorkOrderCard. Agent: AgentIdentityCard, AgentStatus, AgentExecutionTrace,
AgentTaskPanel, AgentPermissionPanel. Evidence: EvidenceViewer,
ProvenanceTimeline, VerificationReceipt, EvidenceComparison,
ChainOfCustodyPanel. Integration: ConnectorCard, IntegrationStatus,
ConnectionWizard, WebhookInspector, MappingStudio, APIExecutionTrace.
Blockchain: ChainIdentity, ProofAnchorCard, MerkleProofViewer,
TransactionTimeline, FinalityIndicator. Feedback: Toast, Alert, Dialog, Drawer,
CommandPalette, Skeleton, EmptyState, ErrorBoundary, LoadingBoundary. Plus the
Tv* primitives. Every component has a documented contract in
`documentation/contracts.ts` (props, variants, states, responsive behaviour,
accessibility contract), rendered in the portal.

Loading: RelayLoader, EvidenceScan, NetworkSync, GeoTileLoading,
AgentActivation, ProofConstruction, ChainConfirmation, DataReconciliation,
RouteSkeleton, OperationLoader, DelayedShow and **LoadingContainer**
(delayed appearance, timeout escalation, cancellation). No fake percentages.

Errors: 11 branded codes + UNEXPECTED_ERROR with stable codes, recoverability,
retry, diagnostic reference and support copy; TvErrorBoundary,
SceneErrorBoundary, ConnectorBoundary, NetworkBoundary (status mapping),
LoadingBoundary (Suspense + error), RouteError + root/segment error.tsx
boundaries.

Dedicated mobile surfaces: MobileNavigation, MobileCaseWorkspace,
MobileEvidenceCapture, MobileApprovalExperience, MobileNotifications,
MobileConnectionMonitor; touch targets 44px on coarse pointers; safe-area
padding; responsive tables become card lists when `DataGrid.renderMobileRow`
is supplied.

### 7. The Living Relay 3D engine

Custom Three.js/R3F scene: GLSL terrain-contour globe (value-noise FBM +
graticule + fresnel atmosphere), instanced data nodes, flow-shader bezier arcs,
device-tier quality controller, WebGL-loss + context-restoration, reduced-motion
respect, hidden-tab pause, data-grounded static SVG fallback (shared
`maps/projection.ts`), explicit `disposeScene` disposal on unmount/context loss,
and frame-budget auto-degrade. Large datasets (>40 nodes+links) are processed by
a geometry Web Worker (`3d/relay-geometry.worker.ts`) with synchronous fallback.

Data honesty: the renderer draws exactly the dataset supplied. `/app/relay3d` and
`/design-system/3d` request `GET /api/relay/dataset` (permission `relay.view`),
which returns nodes built only from real cases carrying persisted geocode
coordinates (`Case.latitude/longitude`, populated at intake only when
`TAVYRA_GEOCODE_ENABLED=true` and Nominatim succeeds); links connect existing
cases sharing a category (capped at 40). When no geocoded cases exist the view
falls back to the clearly-labelled **SYNTHETIC DEMO DATA** dataset — coordinates
and network activity are never fabricated. 3D routes are client-only
(`next/dynamic`, `ssr:false`) with layout-preserving skeletons.

### 8. Documentation portal (13 routes)

`/design-system` · `/design-system/foundations` · `/design-system/themes` ·
`/design-system/colors` (interactive token inspector + live contrast matrix) ·
`/design-system/typography` · `/design-system/icons` · `/design-system/glyphs` ·
`/design-system/motion` · `/design-system/3d` · `/design-system/components`
(previews + component contracts) · `/design-system/patterns` (loading lifecycle,
error codes, network boundary, SSR/CSR rules, dedicated mobile experiences) ·
`/design-system/accessibility` (also public `/accessibility`) ·
`/design-system/asset-registry`. `/design-system/access` is access-control
administration. Includes ⌘K command palette, workspace switcher and preference
controls.

### 9. Source paths of note

- `src/lib/relay-dataset.ts` — pure live-dataset mapping (stage→kind, weight
  clamp, label cap, category links cap 40).
- `src/lib/asset-manifest.ts` + `docs/ASSET_MANIFEST.md` — provenance register
  with author, method, licence, ownership and editable source for every asset.
- `src/app/api/relay/dataset/route.ts` — live relay dataset endpoint.

### 10. Quality gates

```bash
node scripts/build-tokens.mjs   # tokens (DTCG) + CSS/TS emission + WCAG audit (fail on violation)
node scripts/build-brand.mjs    # brand geometry emission (idempotent)
bun run typecheck               # tsc --noEmit
bun run lint                    # eslint
bun run test                    # vitest: packages/tavyra-design-system/tests/* + app/fabric suites
bun run test:e2e                # Playwright: workflow lifecycle, visual regression (3 themes), design-system quality
bun run build                   # production build (worker bundle, dynamic ssr:false routes, CSS imports)
```

See `docs/ACCESSIBILITY.md`, `docs/RENDERING_STRATEGY.md`,
`docs/PERFORMANCE_AUDIT.md` and `docs/ASSET_MANIFEST.md` for the companion
deliverables.
