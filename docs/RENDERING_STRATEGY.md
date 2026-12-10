# TAVYRA — Rendering Strategy (SSR / CSR / SSG)

**Deployment context for this environment:** the preview surface exposes a single
visible route (`/`). TAVYRA therefore ships as one server-rendered shell with
**hash-based internal routing**. The empty hash (and `#/landing`) renders the
flagship **product landing page** — its own full-bleed chrome, statically
prerendered markup. All other views (`#/overview`, `#/colors`, `#/operations`,
…) render inside the design-system portal shell. This preserves every SSR/CSR
contract below while respecting the single-route deployment constraint. In a
full product deployment the same rules map 1:1 onto the route table from the
master specification (`/`, `/report`, `/app/*`, `/design-system/*`).

## Route / component assignment

| Surface | Rendering | Rationale |
|---|---|---|
| Root layout (`layout.tsx`) | **Server** | Fonts via `next/font` (self-hosted at build), metadata, first-paint theme script. Font variable classes live on `<html>` so the generated token chain resolves at the root. |
| `page.tsx` | **Server Component** | Composes client providers (`ThemeProvider`, `ToastProvider`) and the portal shell. |
| **Landing page** (`landing.tsx` + `landing-sections.tsx`) | Client island, SSR-rendered markup | Product surface: hero with authored SVG geometry, capability/provenance/design-system/governance bands, footer. Reveal animations respect the motion preference. |
| Living Relay landing island (`views/relay-island`) | Client-only (`next/dynamic`, `ssr:false`) | Three.js stays out of the landing bundle; static projection + dataset table are the accessible alternatives. |
| Portal shell (`portal.tsx`) | Client island | Command navigation, ⌘K palette, hash router, preference controls. |
| Overview / Foundations / Themes / Colors / Typography | Client (dynamic import) | Route-level code splitting keeps authoring surfaces out of the landing bundle. |
| Icons / Glyphs views | Client (dynamic import) | Gallery filtering; pure SVG output. |
| Auth / intake / cases / operations | Client (dynamic import) | Destination-specific data and loading states; heavy route modules stay out of the initial bundle. |
| **Operations demo** (`operations`) | Client-only (`next/dynamic`, `ssr: false`) | Heavy composition + 3D island. |
| All views | Hash-routed inside one shell | Route transitions are interruption-safe, `AnimatePresence mode="wait"`. |

## Rules implemented (and enforced in code review)

1. **Root layout stays server-rendered.** Only `<html>`, fonts, metadata and
   the inline first-paint script live there. The layout reads `x-nonce` from
   request headers to nonce that script, which makes the shell dynamically
   rendered per request (a nonce cannot be applied to static HTML). This is the
   documented CSP trade-off from `src/proxy.ts`: strict script CSP over static
   landing markup.
2. **First-paint theme/motion initialization** runs before hydration
   (inline script writing `data-theme` / `data-motion`) — no incorrect-theme
   flash on any navigation or refresh.
3. **Client components stay modular.** No app-wide `"use client"` boundary;
   the server component tree ends at the provider layer.
4. **Browser-only modules are explicit client-only islands** (`next/dynamic`,
   `ssr: false`) with layout-preserving skeletons (`RouteSkeleton`).
5. **Deterministic initial markup.** No `Date.now()`/`Math.random()` during
   render; no `window`/`localStorage` access outside effects or external
   stores (`useSyncExternalStore` with server snapshots).
6. **Hydration safety.** Preferences synchronize from DOM attributes written
   pre-hydration; server snapshots are honest (`motion off`, `haptics off`).
   Blanket `suppressHydrationWarning` is prohibited.
7. **Data fetching.** Synthetic datasets are labelled. Live contributor cases, session identity and the
   operator lifecycle use same-origin JSON APIs with server-enforced ownership and role checks.
8. **Error/loading boundaries in both modes.** `loading.tsx`-equivalent
   skeletons, `TvErrorBoundary`, scene boundary and connector boundary all
   render in SSR and CSR paths.

## Verification checklist (executed)

- [x] Direct load of every internal route (`#/…`) renders without warnings.
- [x] Refresh on deep-linked hash routes — theme persists, no flash.
- [x] Browser back/forward across hash routes.
- [x] Client-side navigation produces no hydration warnings (dev console clean).
- [x] 3D island renders client-side only; server HTML contains the skeleton.
- [x] Theme switch (abyss → porcelain → obsidian) updates all surfaces without reload.
