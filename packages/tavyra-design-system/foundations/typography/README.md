# Typography (foundations)

Tokens: `typography.family`, `typography.size`, `typography.lineHeight`, `typography.letterSpacing`, `typography.weight` in `tokens/primitives.json`.

- **Sora** — display + editorial headings (`--font-tvy-display`, SIL OFL 1.1).
- **Inter** — interface and body (`--font-tvy-sans`, SIL OFL 1.1).
- **IBM Plex Mono** — case IDs, coordinates, transaction identifiers, logs and timestamps (`--font-tvy-mono`, SIL OFL 1.1).
- All three are self-hosted through `next/font` (no runtime CDN).

Scale: `displayXl 4rem → displayL 3.25rem → h1 2.5rem → h2 2rem → h3 1.625rem → h4 1.3125rem → bodyL 1.125rem → bodyM 0.9375rem → bodyS 0.8125rem → label 0.75rem → micro 0.625rem → monoS 0.78125rem → monoM 0.875rem`.

Line heights: tight 1.05 · snug 1.2 · heading 1.3 · body 1.55 · dense 1.45 · label 1.3. Tracking: display −0.02em · heading −0.012em · label +0.06em · micro +0.09em · mono −0.01em.

Rules:

- Operational numbers use `.tvy-num` (`font-variant-numeric: tabular-nums; font-feature-settings: "tnum" 1`) and the mono family for identifiers.
- Reading measure is capped at 72ch (`.tvy-measure`).
- Truncation is allowed only where the full value remains available via tooltip, title or the record itself.
- Micro labels never carry information required to understand a state; dynamic browser text scaling must remain readable on desktop, tablet and mobile (display XL steps down to display L below 640px).
