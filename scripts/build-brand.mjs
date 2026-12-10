#!/usr/bin/env node
/**
 * TAVYRA brand identity build engine.
 *
 * ART DIRECTION — "The Living Relay" emblem (original, authored geometry):
 *   · Central core node ......... the community.
 *   · Three orbital paths ....... connected organizations (outer / middle / inner).
 *   · Three gates ............... understand, verify, act (ring breaks at N/E/S/W bands).
 *   · Relay stem ................ a signal threading down the aligned top gates
 *                                 into the core; with the outer path it forms
 *                                 the TAVYRA "T".
 *   · Open gate + signal node ... continued access; a signal in motion.
 *
 * The logotype is generated from the licensed Sora SemiBold font file
 * (SIL Open Font Licence) converted to editable outlines with opentype.js.
 * Every output is hand-reviewable SVG source — no raster, no generative imagery.
 *
 * Outputs → packages/tavyra-design-system/brand/*.svg and src/app/icon.svg
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import opentype from "opentype.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BRAND = resolve(ROOT, "packages/tavyra-design-system/brand");

/* ------------------------------ emblem engine ----------------------------- */

const rad = (deg) => (deg * Math.PI) / 180;
const pt = (cx, cy, r, deg) => [cx + r * Math.cos(rad(deg)), cy + r * Math.sin(rad(deg))];
/** Clockwise SVG arc from angle a1 -> a2 on circle (cx,cy,r). */
function arcPath(cx, cy, r, a1, a2) {
  const [x1, y1] = pt(cx, cy, r, a1);
  const [x2, y2] = pt(cx, cy, r, a2);
  const sweep = ((a2 - a1 + 360) % 360) || 360;
  const large = sweep > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

// Emblem geometry on the 128-unit construction grid, C=(64,64).
const EMBLEM = {
  outer: [arcPath(64, 64, 44, 108, 72)], // continuous through top, open gate at bottom
  middle: [arcPath(64, 64, 32, 280, 80), arcPath(64, 64, 32, 100, 260)], // gates N/S
  inner: [arcPath(64, 64, 20, 290, 70), arcPath(64, 64, 20, 110, 250)], // wider N/S gates receive the stem
  stem: "M 64 28 L 64 44.5",
  core: "M 64 54.5 a 9.5 9.5 0 1 0 0.001 0 Z M 64 60.5 a 3.5 3.5 0 1 1 -0.001 0 Z", // ring-with-punch (evenodd)
  signal: { x: +(64 + 51 * Math.cos(rad(96))).toFixed(2), y: +(64 + 51 * Math.sin(rad(96))).toFixed(2), r: 5.5 },
  strokeWidths: { outer: 8, middle: 7, inner: 9, stem: 8 },
};

function emblemGroup({ accent = "currentColor", structural = "currentColor", signalColor = accent, size = 128, x = 0, y = 0 } = {}) {
  const s = size / 128;
  return `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${s.toFixed(5)})">
  <path d="${EMBLEM.outer.join(" ")}" fill="none" stroke="${structural}" stroke-width="${EMBLEM.strokeWidths.outer}" stroke-linecap="round"/>
  <path d="${EMBLEM.middle.join(" ")}" fill="none" stroke="${structural}" stroke-width="${EMBLEM.strokeWidths.middle}" stroke-linecap="round"/>
  <path d="${EMBLEM.inner.join(" ")}" fill="none" stroke="${structural}" stroke-width="${EMBLEM.strokeWidths.inner}" stroke-linecap="round"/>
  <path d="${EMBLEM.stem}" fill="none" stroke="${accent}" stroke-width="${EMBLEM.strokeWidths.stem}" stroke-linecap="round"/>
  <path d="${EMBLEM.core}" fill="${accent}" fill-rule="evenodd"/>
  <circle cx="${EMBLEM.signal.x}" cy="${EMBLEM.signal.y}" r="${EMBLEM.signal.r}" fill="${signalColor}"/>
</g>`;
}

/* ------------------------------- logotype --------------------------------- */

const font = opentype.parse(readFileSync(resolve(BRAND, "Sora-SemiBold.ttf")).buffer);
const rawPath = font.getPath("TAVYRA", 0, 0, 72, { kerning: true, tracking: -18 });
const bb = rawPath.getBoundingBox();
const W = bb.x2 - bb.x1;
const H = bb.y2 - bb.y1;
// Normalized logotype path data (origin at top-left of ink), baseline-consistent.
const logotypePathData = (() => {
  const p = font.getPath("TAVYRA", -bb.x1, -bb.y1, 72, { kerning: true, tracking: -18 });
  return p.toPathData(2);
})();

/** Wordmark group scaled to a given cap height. */
function wordmarkGroup({ x = 0, y = 0, capHeight = 20, fill = "currentColor" } = {}) {
  const s = capHeight / H;
  return `<g transform="translate(${x} ${y}) scale(${s.toFixed(5)})"><path d="${logotypePathData}" fill="${fill}"/></g>`;
}
const wordmarkWidth = (capHeight) => W * (capHeight / H);

/* --------------------------------- SVG out -------------------------------- */

const SVG_HEAD = (w, h, extra = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" ${extra} role="img" aria-label="TAVYRA">`;

// 1. Symbol only (current colour, square)
writeFileSync(
  resolve(BRAND, "tavyra-symbol.svg"),
  `${SVG_HEAD(128, 128)}\n${emblemGroup({})}\n</svg>\n`
);

// 2. Symbol — brand colour variant (teal structure, ink stem/core, coral signal)
writeFileSync(
  resolve(BRAND, "tavyra-symbol-brand.svg"),
  `${SVG_HEAD(128, 128)}\n${emblemGroup({ accent: "#27D5BF", structural: "#27D5BF", signalColor: "#FF8064" })}\n</svg>\n`
);

// 3. Symbol — duotone: teal accent + neutral structure (dark environments)
writeFileSync(
  resolve(BRAND, "tavyra-symbol-duotone-dark.svg"),
  `${SVG_HEAD(128, 128)}\n${emblemGroup({ accent: "#27D5BF", structural: "#E8F0F1", signalColor: "#FF8064" })}\n</svg>\n`
);

// 4. Symbol — duotone light environments
writeFileSync(
  resolve(BRAND, "tavyra-symbol-duotone-light.svg"),
  `${SVG_HEAD(128, 128)}\n${emblemGroup({ accent: "#0C7E71", structural: "#12262E", signalColor: "#D94A2E" })}\n</svg>\n`
);

// 5. Horizontal lockup — symbol + wordmark (current colour)
{
  const cap = 22;
  const mark = 40;
  const w = mark + 14 + Math.ceil(wordmarkWidth(cap));
  const h = 48;
  const wmTop = h / 2 - cap / 2;
  writeFileSync(
    resolve(BRAND, "tavyra-logo-horizontal.svg"),
    `${SVG_HEAD(w, h)}\n${emblemGroup({ size: mark })}\n${wordmarkGroup({ x: mark + 14, y: wmTop - 2, capHeight: cap })}\n</svg>\n`
  );
}

// 6. Stacked lockup — symbol over wordmark (current colour)
{
  const cap = 15;
  const mark = 44;
  const w = Math.ceil(wordmarkWidth(cap));
  const h = mark + 12 + cap + 4;
  const wmTop = mark + 12;
  const emblemSvg = emblemGroup({ size: mark, x: (w - mark) / 2 - EMBLEM.signal.x * (mark / 128), y: 0 });
  // optical centering: emblem ink extends to the signal node (x≈58.7) — center on 64 instead of bbox
  writeFileSync(
    resolve(BRAND, "tavyra-logo-stacked.svg"),
    `${SVG_HEAD(w, h)}\n${emblemSvg}\n${wordmarkGroup({ x: (w - wordmarkWidth(cap)) / 2, y: wmTop, capHeight: cap })}\n</svg>\n`
  );
}

// 7. Logotype standalone
{
  const cap = 20;
  const w = Math.ceil(wordmarkWidth(cap));
  writeFileSync(
    resolve(BRAND, "tavyra-logotype.svg"),
    `${SVG_HEAD(w, cap + 2)}\n${wordmarkGroup({ y: 1, capHeight: cap })}\n</svg>\n`
  );
}

// 8. App icon — rounded square, abyss gradient, brand emblem (512 grid)
writeFileSync(
  resolve(BRAND, "tavyra-app-icon.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="TAVYRA app icon">
  <defs>
    <linearGradient id="tvy-app-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#07151C"/><stop offset="0.58" stop-color="#10313B"/><stop offset="1" stop-color="#174B50"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="116" fill="url(#tvy-app-bg)"/>
  <g transform="translate(112 100) scale(2.25)">
    ${emblemGroup({ accent: "#27D5BF", structural: "#E8F0F1", signalColor: "#FF8064", size: 128 }).replace('<g transform="scale(1.0000)">', "<g>")}
  </g>
</svg>
`
);

// 9. Compact favicon emblem (simplified strokes for 16–32px rendering)
writeFileSync(
  resolve(BRAND, "tavyra-compact.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" role="img" aria-label="TAVYRA">
  <path d="${EMBLEM.outer.join(" ")}" fill="none" stroke="#27D5BF" stroke-width="10" stroke-linecap="round"/>
  <path d="${EMBLEM.stem}" fill="none" stroke="#27D5BF" stroke-width="9" stroke-linecap="round"/>
  <path d="M 64 52 a 12 12 0 1 0 0.001 0 Z" fill="#E8F0F1"/>
</svg>
`
);

// 10. Construction grid — documented geometry (for the design-system portal)
{
  const g = [];
  for (let i = 16; i <= 112; i += 16) g.push(`M ${i} 16 L ${i} 112 M 16 ${i} L 112 ${i}`);
  writeFileSync(
    resolve(BRAND, "tavyra-symbol-construction.svg"),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" role="img" aria-label="TAVYRA emblem construction grid">
  <path d="${g.join(" ")}" stroke="#9387FF22" stroke-width="1" fill="none"/>
  <circle cx="64" cy="64" r="44" fill="none" stroke="#9387FF55" stroke-width="1" stroke-dasharray="3 3"/>
  <circle cx="64" cy="64" r="32" fill="none" stroke="#9387FF55" stroke-width="1" stroke-dasharray="3 3"/>
  <circle cx="64" cy="64" r="20" fill="none" stroke="#9387FF55" stroke-width="1" stroke-dasharray="3 3"/>
  <line x1="64" y1="8" x2="64" y2="120" stroke="#9387FF77" stroke-width="1" stroke-dasharray="4 3"/>
  <line x1="8" y1="64" x2="120" y2="64" stroke="#9387FF77" stroke-width="1" stroke-dasharray="4 3"/>
  ${emblemGroup({ accent: "#27D5BF", structural: "#E8F0F1", signalColor: "#FF8064" })}
  <circle cx="${EMBLEM.signal.x}" cy="${EMBLEM.signal.y}" r="9" fill="none" stroke="#FF8064" stroke-width="1" stroke-dasharray="2 2"/>
</svg>
`
  );
}

// 11. Favicon for the application (Next.js app/icon.svg)
writeFileSync(resolve(ROOT, "src/app/icon.svg"), readFileSync(resolve(BRAND, "tavyra-compact.svg")));

// 12. Machine-readable emblem source (consumed by React components + 3D)
writeFileSync(
  resolve(BRAND, "emblem.json"),
  JSON.stringify(
    {
      grid: 128,
      center: [64, 64],
      paths: {
        outer: EMBLEM.outer,
        middle: EMBLEM.middle,
        inner: EMBLEM.inner,
        stem: EMBLEM.stem,
        core: EMBLEM.core,
      },
      strokeWidths: EMBLEM.strokeWidths,
      signalNode: EMBLEM.signal,
      meaning: {
        core: "community",
        outerPath: "connected organizations",
        gates: ["understand", "verify", "act"],
        stem: "signal threading into the core; forms the TAVYRA T with the outer path",
        openGate: "continued access and resolution",
        signalNode: "a signal in motion",
      },
      licence: "TAVYRA original artwork — authored geometry. See ASSET_MANIFEST.md.",
    },
    null,
    2
  )
);

console.log("Brand family built:", [
  "tavyra-symbol.svg", "tavyra-symbol-brand.svg", "tavyra-symbol-duotone-dark.svg", "tavyra-symbol-duotone-light.svg",
  "tavyra-logo-horizontal.svg", "tavyra-logo-stacked.svg", "tavyra-logotype.svg",
  "tavyra-app-icon.svg", "tavyra-compact.svg", "tavyra-symbol-construction.svg", "emblem.json",
].join(", "));
