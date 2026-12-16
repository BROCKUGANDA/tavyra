# Illustrations

TAVYRA ships no decorative stock illustrations and no AI-generated imagery. The only "illustration" asset is authored, token-driven vector geometry:

- `signal-route.tsx` — `SignalRouteIllustration`: the emblem's relay arcs extended into a three-stage signal route (source → relay core → verified resolution). Used in the landing hero. Pure SVG paths, colours via semantic tokens, motion via the shared keyframes and paused when motion is off.

Rules:

1. New illustration must be authored geometry (SVG paths, geometric primitives) and reviewed by the implementation team; editable source is canonical.
2. No external image URLs, raster artwork, or generative-image tool output.
3. Every asset is recorded in `docs/ASSET_MANIFEST.md` / `src/lib/asset-manifest.ts` with source, author, method, licence and ownership.
