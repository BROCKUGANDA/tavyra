# Typography (identity specification)

TAVYRA's typographic identity is deliberately authored rather than system-default:

- **Display / editorial — Sora** (SemiBold 600; variable weights where supported). Carries headlines, identity lockups and numbers of record.
- **Interface / body — Inter** (400 / 500 / 600). Carries body text, controls and dense operational reading.
- **Technical / mono — IBM Plex Mono** (400 / 500 / 600). Case IDs, coordinates, transaction identifiers, policy names, logs and timestamps.

All three families are open-licensed (SIL Open Font License 1.1) and self-hosted at build time through `next/font` — no runtime CDN and no unlicensed files. The outline logotype in `brand/tavyra-logotype.svg` is derived from Sora SemiBold.

Role mapping and utilities (`src/app/globals.css`): `.tvy-display-xl`, `.tvy-display-l`, `.tvy-h1..h4`, `.tvy-body-l/m/s`, `.tvy-label`, `.tvy-micro`, `.tvy-mono`, `.tvy-mono-s`, `.tvy-num` (tabular numerals), `.tvy-measure` (72ch).

Token source: `tokens/primitives.json → typography`. Sizes, line-heights, tracking and weights are only defined there. Truncation is allowed only when the full text is available elsewhere (tooltip/title/record); never truncate identifiers without an accessible full value. Full foundation rules: `foundations/typography/README.md`.
