# @tavyra/design-system

TAVYRA's original design system — canonical source for every token, asset, visual engine and component.

## Single source of truth

- **Tokens** live in `tokens/` (`primitives.json`, `semantic.json`, `component.json`, `themes/*.json`). No component or page hardcodes visual values; components consume semantic roles through the generated CSS variables and TypeScript types in `generated/`.
- **Regenerate** after editing canonical sources:
  - `node scripts/build-tokens.mjs` → `generated/tokens.css`, `generated/tokens.ts`, `docs/CONTRAST_AUDIT.md` (fails on any WCAG 2.2 AA violation).
  - `node scripts/build-brand.mjs` → brand SVGs + `src/app/icon.svg`.
- Runtime code was formerly under `src/ds/`; that directory no longer exists. Application code imports from `@tavyra/<subpath>`.

## Tree

| Path | Responsibility |
|---|---|
| `tokens/` | Canonical DTCG token values + role catalogue + three themes (`abyss`, `porcelain`, `obsidian`) |
| `foundations/` | Rule-bearing documentation for each foundation (colors, typography, spacing, sizing, radii, shadows, borders, motion, elevation, breakpoints) |
| `brand/` | Emblem geometry, lockups, symbol/compact/app-icon variants, usage rules (`usage.json`) |
| `typography/` | Typographic identity specification |
| `icons/` | 76 hand-authored SVG icons across 15 semantic categories |
| `glyphs/` | 24 constructed Relay Glyphs (17 core + 7 agent identities) + 3D morphology references |
| `illustrations/` | Authored token-driven illustration geometry (no AI/stock imagery) |
| `textures/` | Material and gradient utility classes generated from tokens |
| `shaders/` | Authored GLSL shader sources for the Living Relay |
| `3d/` | Living Relay Three.js/R3F engine, geometry worker, contracts and static fallback |
| `motion/` | Centralized motion engine (tokens, easing, presets, keyframes) |
| `haptics/` | Progressive-enhancement haptic patterns |
| `theme/` | Theme, motion and haptic preference runtime |
| `components/` | Original primitives, overlays, navigation, data and domain components |
| `patterns/` | Loading lifecycle, gating and error/boundary patterns |
| `layouts/` | Page frames, Sidebar and dedicated mobile layouts |
| `charts/` | Chart panel + palette helpers |
| `maps/` | Map projection + map palette contract |
| `accessibility/` | Skip link, live region and accessibility contract notes |
| `documentation/` | Documentation index and component contracts registry |
| `generated/` | Generated CSS variables and TypeScript token constants — never edit by hand |
| `tests/` | Design-system quality gates (vitest) |

## Rules

1. Artwork is authored geometry/SVG/code — never AI-generated imagery, stock art or icon libraries.
2. Tokens are the only source of visual values; raw hex is rejected outside documented allowlists.
3. Every production asset is recorded in `src/lib/asset-manifest.ts` / `docs/ASSET_MANIFEST.md`.
4. Motion respects `prefers-reduced-motion` and the user motion setting; haptics are optional and never encode required information.
5. The 3D Living Relay is never required for essential operations; a data-grounded static SVG fallback ships with it.
