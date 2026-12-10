# TAVYRA Asset Ownership & Provenance Register

**Creative directive compliance:** zero AI-generated visual assets. Every
production asset is authored, drawn or coded by the implementation team,
reviewed and manually refined. Editable source is canonical — never only
exports. This register is mirrored in the portal (`#/assets`).

| Asset | Required source | This implementation | Authoring method | Licence / ownership | Editable source |
|---|---|---|---|---|---|
| Logo / emblem | Hand-authored vector | ✅ pass | Computed vector geometry — arcs on the 128-unit construction grid, authored in `scripts/build-brand.mjs`; every curve reviewed by hand | TAVYRA original artwork — all rights reserved by the project | `packages/tavyra-design-system/brand/*.svg`, `emblem.json` |
| Logotype | Licensed typeface outlines | ✅ pass | Sora SemiBold converted to editable outlines via opentype.js, tightened tracking — no text-to-image tools | Sora — SIL Open Font License 1.1 | `brand/tavyra-logotype.svg` |
| Icons (75) | Custom SVG paths | ✅ pass | Hand-authored on the 24-grid: 1.75px stroke family, geometric primitives, optical corrections, pixel-snapped half units | TAVYRA original artwork | `packages/tavyra-design-system/icons/index.tsx` |
| Relay glyphs (19) | Original geometric construction | ✅ pass | 48-grid construction system: radii 6/12/18/21, node diameters 3/5/7, 15° angular snap — documented per glyph | TAVYRA original artwork | `packages/tavyra-design-system/glyphs/index.tsx` |
| Illustrations | Human-authored vector | ✅ pass (none by policy) | The system uses structural visualization (charts, maps, glyphs) instead of decorative illustration | n/a | `illustrations/` empty by policy |
| Textures / backgrounds | Procedural CSS or authored SVG | ✅ pass | Materials are token-driven CSS: matte ceramic, brushed mineral, glass (overlay only), cartographic linework — zero bitmap textures | TAVYRA original artwork | `src/app/globals.css`, `generated/tokens.css` |
| 3D models | Procedural geometry | ✅ pass | Procedural sphere, instanced data nodes, quadratic-bezier tube arcs — no imported model files | TAVYRA original artwork | `src/ds/relay3d.tsx` |
| Shaders | Original GLSL source | ✅ pass | Terrain contour shader (value-noise FBM), flow-arc shader, fresnel atmosphere — written for TAVYRA, reviewed line by line | TAVYRA original artwork | `src/ds/relay3d.tsx` |
| Typography | Properly licensed font files | ✅ pass | Sora / Inter / IBM Plex Mono self-hosted via `next/font` — pinned files, no runtime CDN | SIL Open Font License 1.1 (all three) | `src/app/layout.tsx`, `brand/Sora-SemiBold.ttf` |
| Animations | Authored CSS / JS / SVG | ✅ pass | Motion engine with token durations + authored cubic-bezier curves; hand-written keyframes; framer-motion presets | TAVYRA original artwork | `src/ds/motion.ts`, `globals.css` |
| App icon / favicon | Hand-authored vector | ✅ pass | Derived from the emblem geometry engine with icon-specific optical simplification | TAVYRA original artwork | `brand/tavyra-app-icon.svg`, `src/app/icon.svg` |
| External image URLs | None permitted | ✅ pass | Zero external image references — all visuals are inline SVG, CSS or WebGL | n/a | verified by portal audit |

## Provenance gate (engineering workflow)

1. New assets enter **only** through this registry with author, method, licence
   and editable source recorded.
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
