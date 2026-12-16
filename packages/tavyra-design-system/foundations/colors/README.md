# Colors

Source: `tokens/primitives.json` (raw ramps), `tokens/semantic.json` (meaning roles), `tokens/themes/{abyss,porcelain,obsidian}.json` (resolved values).

Rules:

- Components consume **semantic roles only** (`color.text.primary`, `color.surface.panel`, `color.status.dangerFg`, …) — never primitives or component names.
- Roles describe meaning, not components. Brand palette is never recoloured per component.
- Three complete themes resolve every semantic role: **ABYSS** (dark operating environment), **PORCELAIN** (warm light), **OBSIDIAN** (high-contrast command mode).
- Focus: `color.focus.ring` on `color.surface.panel` ≥ 3:1; `:focus-visible` uses the 2px focus border token with 2px offset, never removed.
- Selection: `color.selection.bg` / `color.selection.fg`; overlay treatments use `color.overlay.scrim` / `color.overlay.backdrop`.
- Contrast thresholds enforced by `scripts/build-tokens.mjs` and the design-system tests:
  - text and status foreground roles against every surface (`canvas`, `workspace`, `panel`, `elevated`, `sunken`): **≥ 4.5:1**;
  - quiet status foreground on its status background: **≥ 4.5:1**;
  - signals, chart series, primary action fill and focus ring against every surface: **≥ 3.0:1** (non-text);
  - `color.border.strong` against `color.surface.sunken`: **≥ 3.0:1** (interactive control boundary).
- Disabled states use `color.text.disabled` / `color.action.disabled` and are never the sole channel for status meaning.
