# Elevation

Tokens: `elevation.zIndex.*` in `tokens/primitives.json`; surface roles and shadows in `tokens/themes/*.json`.

Z-index ladder: base 0 · elevated 10 · sticky 20 · header 30 · sidebar 40 · popover 50 · dropdown 60 · drawer 70 · modal 80 · toast 90 · critical 100.

Layer → token mapping:

| Layer | Surface | Depth |
|---|---|---|
| Canvas | `color.surface.canvas` | flat |
| Primary workspace | `color.surface.workspace` | flat/low |
| Secondary workspace / panels | `color.surface.panel` | low/medium |
| Floating panels, popovers, dialogs | `color.surface.elevated` | `shadow.floating` / `shadow.modal` + highlight edge |
| Command overlays | `color.surface.overlay` + `color.overlay.scrim` backdrop | `shadow.modal` |
| Immersive surfaces | `color.surface.atmosphere` | subtle inset highlight (matte/atmosphere materials) |

Surface transitions use the motion engine's standard/emphasized curves. Glass treatment is reserved for overlays and navigation chrome — never applied indiscriminately.
