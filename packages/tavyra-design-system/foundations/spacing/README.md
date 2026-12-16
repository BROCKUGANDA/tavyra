# Spacing

Tokens: `space.*` in `tokens/primitives.json`.

- Base system is eight-point: 0, 8, 16, 24, 32, 40, 48, 64, 80, 96, 128px.
- Controlled four-point exceptions: `space.1 = 4px`, `space.3 = 12px`, `space.5 = 20px` — used for dense controls, inline gaps and compact table paddings only.
- Layout containers: narrow reading 720px, standard 1120px, wide 1320px, operations 1600px (see `sizing.layout.container*`).
- Sidebar widths 264px expanded / 64px rail; topbar 56px; inspector 360px.
- Grids: 4/12-column responsive layouts with 16px gap mobile → 24px desktop; table density modes comfortable 48px / compact 40px / dense 32px row heights (`component.table.rowHeight*`).
- Form spacing uses `component.input.*` (label gap 8px, helper gap 4px, control height 32/36/40px).
