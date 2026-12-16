# TAVYRA — Performance & Memory Audit

**Build under test:** production build (`bun run build` → `next build --webpack && node scripts/copy-standalone.mjs`) on Windows/Chromium, Next.js 16.4.5, Bun 1.4.2.
`next build` succeeded: compiled in ~2.6 min, TypeScript clean, **38 static pages generated**, route table includes `/`, `/auth`, `/signup`, `/app/*` (15 routes), `/design-system/*` (13 routes + `/design-system/access`), `/track/[reference]`, `/report`, and the API route tree including `/api/relay/dataset`.

> Next.js 16's build summary prints the route list without a First Load JS table, so the measurements below were taken directly from the built standalone server (`PORT=3010 bun .next/standalone/server.js`) and the emitted artifacts in `.next/static/chunks`, not estimated.

## Measured payloads (uncompressed, production standalone)

| Route | Initial JS requests / decoded | All JS after hydration / decoded | HTML document | Notes |
|---|---:|---:|---:|---|
| `/` (public landing) | 16 · 963.5 KiB | 22 · 1,893.1 KiB | 102.2 KiB | Includes the lazily imported landing relay island after hydration; the server HTML contains **no `<canvas>`** |
| `/auth` | 15 · 919.0 KiB | 16 · 930.8 KiB | 38.8 KiB | Public auth surface |

Artifact inventory after build:

- **111** client JS chunks in `.next/static/chunks` (recursive), **2,967.5 KiB** total uncompressed across all routes and lazily loaded surfaces (not the initial load of any single route).
- Largest isolated chunk: `bd904a5c.211b39d0730ef39e.js` — **376.8 kB** — contains the Three.js/WebGL renderer and is loaded only through the `next/dynamic(..., { ssr:false })` boundaries.
- Other large shared chunks: `4413-fa8f7c65c33d7b7e.js` 375.6 kB, `b536a0f1.54596bf00c2c98d6.js` 359.5 kB, `3794-7f7b4709fc32c932.js` 236.7 kB, framework 185.2 kB, main 129.5 kB, polyfills 110.0 kB.
- `react-loadable-manifest.json` records the explicit client-only dynamic boundaries:
  - `app/app/relay3d/page.tsx → @/portal/views/relay-view`
  - `app/design-system/3d/page.tsx → @/portal/views/relay-view`
  - `portal/landing-sections.tsx → ./views/relay-island`
- Template leftovers (`lucide-react`, shadcn UI components, unused `tailwind.config.ts` / `components.json`) were removed; zero third-party icon libraries ship.

## 3D isolation & adaptive degradation

- Three.js/R3F enters only via client-only dynamic boundaries (`ssr:false`) with layout-preserving `RouteSkeleton` fallbacks; the landing SSR HTML has no canvas and the accessible static projection + dataset table render independently of WebGL.
- Large relay datasets (`nodes + links > 40`) are processed in a geometry Web Worker (`3d/relay-geometry.worker.ts`) with synchronous main-thread fallback; small datasets stay synchronous.
- Device tier probe: mobile UA / narrow viewport / software renderer → low tier (fewer arcs: 8 vs 18, capped DPR `[1, 1]` vs `[1, 1.5]`, fewer geometry segments).
- Frame budget: `FRAME_BUDGET = { BUDGET_MS: 33, WINDOW_FRAMES: 60, WARMUP_FRAMES: 30 }`. After warm-up, a full window averaging >33 ms triggers a one-way downgrade to low tier and notifies the caller once. Covered by `packages/tavyra-design-system/tests/relay3d.test.ts` (warm-up immunity, slow-window trip, one-way latch, 60fps/boundary immunity, garbage-delta immunity).
- Hidden tab: every `useFrame` loop pauses when `document.visibilityState !== "visible"`.
- Reduced motion: rotation/flow/breath events are disabled; the scene renders a static composed frame and the static SVG fallback is always available.

## Memory contract

- **GPU disposal**: `disposeScene(geometries, materials)` disposes every `TubeGeometry` and `ShaderMaterial` on arc-set replacement and unmount; `gl.dispose()` runs on WebGL context loss so the static fallback never sits on leaked GPU resources. `packages/tavyra-design-system/tests/relay3d.test.ts` asserts every disposer runs even when one throws and asserts the disposal contract remains in `3d/relay3d.tsx`.
- **Instanced geometry**: node spheres and halos use `InstancedMesh`; no per-node mesh allocations.
- **No synthetic activity**: no `setInterval` or `Math.random()` in `3d/relay3d.tsx` (asserted in tests); the scene renders exactly the supplied dataset.
- **Bundle memory**: data hooks abort in-flight requests on unmount (`AbortController`); 3D worker instances terminate on dataset change/unmount.
- **Deterministic gates**: frame-budget tests + disposal tests run in `bun run test` without a GPU; a browser gate in `tests/e2e/design-system-quality.spec.ts` verifies WebGL-off fallback rendering and that the 3D route can mount a canvas.

## How to reproduce

```bash
bun run build
PORT=3010 HOSTNAME=127.0.0.1 NODE_ENV=production bun .next/standalone/server.js
# measure script/HTML payload sizes with Playwright against http://127.0.0.1:3010
bun run test packages/tavyra-design-system/tests/relay3d.test.ts
```
