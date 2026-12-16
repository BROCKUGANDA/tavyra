# TAVYRA Asset Ownership & Provenance Register

**Creative directive compliance:** zero AI-generated visual assets. Every
production asset is authored, drawn or coded by the implementation team,
reviewed and manually refined. Editable source is canonical — never only
exports. This register mirrors `src/lib/asset-manifest.ts` (rendered in the
portal at `/design-system/asset-registry`).

| Asset | Required source | This implementation | Author | Authoring method | Licence | Ownership | Editable source |
|---|---|---|---|---|---|---|---|
| Logo / emblem | Hand-authored vector | ✅ pass | TAVYRA implementation team | Computed vector geometry — arcs on the 128-unit construction grid, authored in `scripts/build-brand.mjs`; every curve reviewed by hand | TAVYRA original artwork | TAVYRA project — all rights reserved | `packages/tavyra-design-system/brand/*.svg`, `emblem.json`, `usage.json` |
| Logotype | Licensed typeface outlines | ✅ pass | TAVYRA implementation team | Sora SemiBold converted to editable outlines via opentype.js, tightened tracking — no text-to-image tools | Sora — SIL Open Font License 1.1 | Typeface authors — SIL OFL 1.1; TAVYRA logotype outlines owned by the TAVYRA project | `packages/tavyra-design-system/brand/tavyra-logotype.svg` |
| Icons (76) | Custom SVG paths | ✅ pass | TAVYRA implementation team | Hand-authored on the 24-grid: 1.75px stroke family (2px optical compensation ≤16px), geometric primitives, optical corrections, pixel-snapped half units | TAVYRA original artwork | TAVYRA project — all rights reserved | `packages/tavyra-design-system/icons/index.tsx` |
| Relay glyphs (24) | Original geometric construction | ✅ pass | TAVYRA implementation team | 48-grid construction system: radii 6/12/18/21, node diameters 3/5/7, 15° angular snap — documented per glyph with 3D morphology references | TAVYRA original artwork | TAVYRA project — all rights reserved | `packages/tavyra-design-system/glyphs/index.tsx` |
| Illustrations | Human-authored vector | ✅ pass | TAVYRA implementation team | Authored token-driven SVG geometry — `SignalRouteIllustration` extends the emblem into a three-stage route; no stock or generative imagery | TAVYRA original artwork | TAVYRA project — all rights reserved | `packages/tavyra-design-system/illustrations/signal-route.tsx` |
| Textures / backgrounds | Procedural CSS or authored SVG | ✅ pass | TAVYRA implementation team | Materials and gradient utilities are token-driven CSS: matte ceramic, brushed mineral, glass (overlay only), atmospheric surfaces, cartographic linework — zero bitmap textures | TAVYRA original artwork | TAVYRA project — all rights reserved | `packages/tavyra-design-system/textures/materials.css`, `gradients.css` |
| 3D models | Procedural geometry | ✅ pass | TAVYRA implementation team | Procedural sphere, instanced data nodes, quadratic-bezier tube arcs — no imported model files | TAVYRA original artwork | TAVYRA project — all rights reserved | `packages/tavyra-design-system/3d/relay3d.tsx`, `geometry.ts` |
| Shaders | Original GLSL source | ✅ pass | TAVYRA implementation team | Terrain contour shader (value-noise FBM), flow-arc shader, fresnel atmosphere — written for TAVYRA, reviewed line by line | TAVYRA original artwork | TAVYRA project — all rights reserved | `packages/tavyra-design-system/shaders/{terrain,flow,atmosphere}.ts` |
| Typography | Properly licensed font files | ✅ pass | Sora, Inter and IBM Plex Mono typeface authors | Sora / Inter / IBM Plex Mono self-hosted via `next/font` — pinned files, no runtime CDN | SIL Open Font License 1.1 (all three) | Typeface authors — SIL OFL 1.1 | `src/app/layout.tsx`, `packages/tavyra-design-system/brand/Sora-SemiBold.ttf` |
| Animations | Authored CSS / JS / SVG | ✅ pass | TAVYRA implementation team | Motion engine: token-derived durations + authored cubic-bezier curves; hand-written keyframes; framer-motion presets | TAVYRA original artwork | TAVYRA project — all rights reserved | `packages/tavyra-design-system/motion/index.ts`, `motion/keyframes.css` |
| App icon / favicon | Hand-authored vector | ✅ pass | TAVYRA implementation team | Derived from the emblem geometry engine with icon-specific optical simplification | TAVYRA original artwork | TAVYRA project — all rights reserved | `packages/tavyra-design-system/brand/tavyra-app-icon.svg`, `src/app/icon.svg` |
| Open Graph image | Authored SVG + raster export | ✅ pass | TAVYRA implementation team | Authored SVG palette/emblem composition at 1200×630 (`public/og-tavyra.svg`); exported to `public/og-tavyra.png` with sharp | TAVYRA original artwork | TAVYRA project — all rights reserved | `public/og-tavyra.svg`, `public/og-tavyra.png` |
| External image URLs | None permitted | ✅ pass | TAVYRA implementation team | Zero external image references — all visuals are inline SVG, CSS or WebGL | n/a | n/a | verified by asset audit tests |

## Provenance gate (engineering workflow)

1. New assets enter **only** through this registry with author, method, licence,
   ownership and editable source recorded.
2. Review **rejects**: AI-generated imagery, unlicensed artwork, unexplained
   external image URLs, generated image placeholders, copied competitor
   branding, fake live-data visualizations.
3. CI runs `node scripts/build-tokens.mjs` (token emission + WCAG audit) and
   `vitest` (token consistency + contrast + registry integrity). Drift fails
   the build.
4. The Living Relay binds to application data. Fabricated network activity is
   a defect, not a feature.
5. Demonstration content is always labelled (`SYNTHETIC DEMO DATA`) and never
   presented as a live organization or integration.
