# Breakpoints

Tokens: `breakpoint.*` in `tokens/primitives.json`.

- xs 360px (small phones) · sm 480px (mobile) · md 768px (tablet) · lg 1024px (laptop) · xl 1280px (desktop) · 2xl 1440px (wide) · 3xl 1728px (ultra-wide).
- Mobile layouts are dedicated compositions below 768px (bottom-safe-area navigation drawer, full-width mobile case workspace, mobile approval/notifications sheets, capture and connection monitor patterns) — not merely shrunk desktop screens.
- Tables become card lists below 768px when `DataGrid.renderMobileRow` is supplied; every chart ships an accompanying data table.
- Touch targets respect the 44px minimum on coarse pointers; layouts respect `env(safe-area-inset-*)`.
