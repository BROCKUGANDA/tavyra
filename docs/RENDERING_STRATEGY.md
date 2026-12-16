# TAVYRA — Rendering Strategy (App Router)

TAVYRA uses the Next.js App Router with one route per surface. There is no
hash-based router; legacy `#/<id>` URLs redirect to real paths through
`src/portal/legacy-hash-redirect.tsx` and `src/lib/route-permissions.ts`.

## Rendering map

| Surface | Rendering | Rationale |
|---|---|---|
| Root layout (`src/app/layout.tsx`) | Server Component | Fonts via `next/font` (self-hosted at build), metadata, viewport `themeColor` from generated tokens, pre-hydration theme/motion/haptic preference script nonced from `x-nonce`. Reading the nonce makes the shell dynamic per request (documented CSP trade-off). |
| Public landing (`src/app/page.tsx`) | Server page composing client providers | The landing markup is SSR-rendered and hydrates as an interactive client island (`LandingPage`); the 3D showcase is a client-only dynamic island (`next/dynamic`, `ssr:false`) with a layout-preserving `RouteSkeleton`. |
| Auth / signup (`/auth`, `/signup`) | Server page + dynamic client views | Auth views load via `next/dynamic` with `RouteSkeleton` fallbacks. |
| Protected `/app/*` | Server layout guard + client views | `src/app/app/layout.tsx` enforces `requireRoutePermission` server-side before rendering; session identity, tour identities and personalized records load client-side through same-origin JSON APIs (`/api/session`, `/api/cases`, `/api/operations/cases`, `/api/integrations/*`, `/api/relay/dataset`). This keeps the shell fast and supports the demo-tour identities. |
| Design-system `/design-system/*` | Server layout guard + client views | `src/app/design-system/layout.tsx` requires `ds.author` server-side; documentation views are client components (SSR-rendered HTML, hydrated for interactivity). |
| Living Relay 3D (`/app/relay3d`, `/design-system/3d`) | Client-only island (`dynamic`, `ssr:false`) | Three.js/R3F never enters the server render path; `RouteSkeleton` preserves layout while the chunk loads. The engine renders the static SVG fallback on SSR/WebGL-off/reduced motion. |
| Portal shell (`src/portal/app-shell.tsx`) | Client component | Role-aware navigation, workspace switcher, ⌘K palette, preference controls, mobile navigation drawer, route announcements (`LiveRegion`). |

## Rules implemented

1. **Root layout stays server-rendered.** Only `<html>`, fonts, metadata, the
   viewport tag and the inline first-paint preference script live there.
2. **First-paint preference initialization** writes `data-theme`,
   `data-motion` and `data-haptics` before hydration — no incorrect-theme
   flash, no hydration mismatch (client reads DOM attributes through
   `useSyncExternalStore` with honest server snapshots).
3. **Explicit client-only boundaries** for browser-dependent modules:
   `next/dynamic(..., { ssr:false, loading: RouteSkeleton })` for the landing
   relay island, `/app/relay3d` and `/design-system/3d`.
4. **Route boundaries in both modes**: segment `loading.tsx` skeletons for
   `/`, `/app`, `/design-system`; `error.tsx` boundaries at root, `/app` and
   `/design-system` delegating to the shared `RouteError`; `TvErrorBoundary`,
   `SceneErrorBoundary`, `ConnectorBoundary`, `NetworkBoundary` and
   `LoadingBoundary` (Suspense + error boundary) for component surfaces.
5. **Deterministic initial markup.** No `Date.now()` / `Math.random()` during
   render; no `window` / `localStorage` access outside effects or external
   stores with server snapshots. Blanket `suppressHydrationWarning` is
   prohibited (the root `<html>` uses a single deliberate one for the
   pre-hydration theme attribute).
6. **Data fetching.** Server layouts enforce RBAC; personalized data uses
   same-origin JSON APIs with server-enforced ownership/role checks. Synthetic
   demonstration data is always labelled (`SYNTHETIC DEMO DATA`); live relay
   nodes come only from persisted geocoded cases.
7. **Skeletons preserve layout**: `RouteSkeleton` variants (`dashboard`,
   `detail`, `table`) occupy the same grid dimensions as the loaded surface.

## Verification

- `tests/e2e/design-system-quality.spec.ts`: hydration console cleanliness on
  `/`, `/design-system`, `/design-system/3d`; server HTML for `/` contains
  `data-theme="abyss"` and no `<canvas>`; WebGL-off fallback; reduced-motion
  behaviour; mobile drawer/workspace flows.
- `tests/e2e/workflow.spec.ts`: full lifecycle across SSR guards, intake
  persistence and operator approvals.
