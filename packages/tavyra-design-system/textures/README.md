# Textures, gradients and materials

Token-driven CSS only — zero bitmap textures, zero raster backgrounds. Imported at the top of `src/app/globals.css` after `generated/tokens.css`.

## Gradients (`gradients.css`)

| Class | Token | Role |
|---|---|---|
| `.tvy-grad-abyss` | `gradient.abyssMineral` | Abyss mineral hero canvases |
| `.tvy-grad-atmosphere` | `gradient.porcelainAtmosphere` | Porcelain atmospheric wash |
| `.tvy-grad-signal` | `gradient.livingSignal` | Living signal / agent accent (sparingly) |
| `.tvy-grad-resolution` | `gradient.relayResolution` | Verified resolution highlight |
| `.tvy-grad-intelligence` | `gradient.intelligenceField` | Intelligence / context accent |
| `.tvy-grad-mineral` | `gradient.mineralDepth` | Oxidized-metal / mineral depth surface |
| `.tvy-grad-topographic` | `gradient.topographic` | Topographic fade |
| `.tvy-grad-verification` | `gradient.verification` | Verification sweep |
| `.tvy-grad-flow` | `gradient.networkFlow` | Network flow direction |
| `.tvy-grad-alert` | `gradient.alertControlled` | Controlled alert wash (never full-bleed) |

Rules: gradients are accents, not backgrounds for every component; never encode status by gradient alone; values resolve per theme so no literal colours appear here.

## Materials (`materials.css`)

| Class | Material | Use |
|---|---|---|
| `.tvy-mat-ceramic` | Matte ceramic | Cards and calm content panels |
| `.tvy-mat-brushed` | Brushed mineral metal | Rare structural headers / feature bands |
| `.tvy-mat-glass` | Translucent glass | Overlay chrome only (topbar, command palette, sticky headers) — never indiscriminately |
| `.tvy-mat-atmos` | Soft atmospheric surface | Hero/showcase surfaces |
| `.tvy-mat-carto` | Fine cartographic linework | Map/relay frames and diagram wells |

All classes live in `@layer components` so utility classes can still refine them; every colour resolves through semantic tokens.
