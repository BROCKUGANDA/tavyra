# Shadows

Tokens: `shadow.*` in `tokens/themes/{abyss,porcelain,obsidian}.json` (seven semantic roles).

- Roles: `flat` (border ring), `low`, `medium`, `high`, `floating`, `modal`, `inset`.
- Dark themes carry hierarchy with layered surface values plus restrained shadows; light themes use softer light-tinted shadows. Borders always participate in the elevation read.
- Use `floating` for drawers/popovers, `modal` for dialogs and command overlays, `inset` for recessed wells. Never stack arbitrary custom box-shadows.
