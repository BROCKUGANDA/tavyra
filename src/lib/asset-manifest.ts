/**
 * TAVYRA ASSET MANIFEST — machine-readable provenance register.
 * Rendered in the portal (Asset Registry) and mirrored in docs/ASSET_MANIFEST.md.
 * Status "pass" requires: recorded author, authoring method, licence, ownership
 * and editable source.
 */
export interface AssetRecord {
  asset: string;
  required: string;
  status: "pass" | "review";
  author: string;
  method: string;
  licence: string;
  ownership: string;
  source: string;
}

const ORIGINAL_AUTHOR = "TAVYRA implementation team";
const ORIGINAL_OWNERSHIP = "TAVYRA project — all rights reserved";

export const ASSET_MANIFEST: AssetRecord[] = [
  {
    asset: "Logo / emblem",
    required: "Hand-authored vector",
    status: "pass",
    author: ORIGINAL_AUTHOR,
    method: "Computed vector geometry — arcs on the 128-unit construction grid, authored in scripts/build-brand.mjs; every curve reviewed and adjusted by hand",
    licence: "TAVYRA original artwork",
    ownership: ORIGINAL_OWNERSHIP,
    source: "packages/tavyra-design-system/brand/*.svg · emblem.json · usage.json",
  },
  {
    asset: "Logotype",
    required: "Licensed typeface outlines",
    status: "pass",
    author: ORIGINAL_AUTHOR,
    method: "Sora SemiBold converted to editable outlines via opentype.js with tightened tracking; no text-to-image tools",
    licence: "Sora — SIL Open Font License 1.1",
    ownership: "Typeface authors — SIL OFL 1.1; TAVYRA logotype outlines owned by the TAVYRA project",
    source: "packages/tavyra-design-system/brand/tavyra-logotype.svg",
  },
  {
    asset: "Icons",
    required: "Custom SVG paths",
    status: "pass",
    author: ORIGINAL_AUTHOR,
    method: "Hand-authored on the 24-grid: 1.75px stroke family, geometric primitives, optical corrections, pixel-snapped half units",
    licence: "TAVYRA original artwork",
    ownership: ORIGINAL_OWNERSHIP,
    source: "packages/tavyra-design-system/icons/index.tsx",
  },
  {
    asset: "Relay glyphs",
    required: "Original geometric construction",
    status: "pass",
    author: ORIGINAL_AUTHOR,
    method: "48-grid construction system (radii 6/12/18/21, node diameters 3/5/7, 15° angular snap) — documented per glyph with 3D morphology references",
    licence: "TAVYRA original artwork",
    ownership: ORIGINAL_OWNERSHIP,
    source: "packages/tavyra-design-system/glyphs/index.tsx",
  },
  {
    asset: "Illustrations",
    required: "Human-authored vector artwork",
    status: "pass",
    author: ORIGINAL_AUTHOR,
    method: "Authored token-driven SVG geometry — signal-route hero diagram extended from the emblem; no stock or generative imagery",
    licence: "TAVYRA original artwork",
    ownership: ORIGINAL_OWNERSHIP,
    source: "packages/tavyra-design-system/illustrations/signal-route.tsx",
  },
  {
    asset: "Textures / backgrounds",
    required: "Procedural CSS or authored SVG",
    status: "pass",
    author: ORIGINAL_AUTHOR,
    method: "Materials and gradient utilities are token-driven CSS (ceramic, brushed mineral, glass, atmospheric, cartographic linework) — no bitmap textures",
    licence: "TAVYRA original artwork",
    ownership: ORIGINAL_OWNERSHIP,
    source: "packages/tavyra-design-system/textures/materials.css · gradients.css",
  },
  {
    asset: "3D models",
    required: "Procedural geometry",
    status: "pass",
    author: ORIGINAL_AUTHOR,
    method: "Procedural sphere + instanced nodes + bezier tube arcs; no imported model files",
    licence: "TAVYRA original artwork",
    ownership: ORIGINAL_OWNERSHIP,
    source: "packages/tavyra-design-system/3d/relay3d.tsx · geometry.ts",
  },
  {
    asset: "Shaders",
    required: "Original GLSL source",
    status: "pass",
    author: ORIGINAL_AUTHOR,
    method: "Terrain contour shader (value-noise FBM), flow arc shader, fresnel atmosphere — written for TAVYRA, reviewed line by line",
    licence: "TAVYRA original artwork",
    ownership: ORIGINAL_OWNERSHIP,
    source: "packages/tavyra-design-system/shaders/{terrain,flow,atmosphere}.ts",
  },
  {
    asset: "Typography",
    required: "Properly licensed font files",
    status: "pass",
    author: "Sora, Inter and IBM Plex Mono typeface authors",
    method: "Sora / Inter / IBM Plex Mono self-hosted via next/font at build time — pinned files, no runtime CDN",
    licence: "SIL Open Font License 1.1 (all three)",
    ownership: "Typeface authors — SIL OFL 1.1",
    source: "src/app/layout.tsx · packages/tavyra-design-system/brand/Sora-SemiBold.ttf",
  },
  {
    asset: "Animations",
    required: "Authored CSS / JS / SVG",
    status: "pass",
    author: ORIGINAL_AUTHOR,
    method: "Motion engine: token-derived durations + authored cubic-bezier curves; hand-written keyframes in motion/keyframes.css; framer-motion presets",
    licence: "TAVYRA original artwork",
    ownership: ORIGINAL_OWNERSHIP,
    source: "packages/tavyra-design-system/motion/index.ts · keyframes.css",
  },
  {
    asset: "App icon / favicon",
    required: "Hand-authored vector",
    status: "pass",
    author: ORIGINAL_AUTHOR,
    method: "Derived from the emblem geometry engine with icon-specific optical simplification",
    licence: "TAVYRA original artwork",
    ownership: ORIGINAL_OWNERSHIP,
    source: "packages/tavyra-design-system/brand/tavyra-app-icon.svg · src/app/icon.svg",
  },
  {
    asset: "Open Graph image",
    required: "Authored SVG + raster export",
    status: "pass",
    author: ORIGINAL_AUTHOR,
    method: "Authored SVG palette/emblem composition at 1200×630 (public/og-tavyra.svg); exported to public/og-tavyra.png with sharp",
    licence: "TAVYRA original artwork",
    ownership: ORIGINAL_OWNERSHIP,
    source: "public/og-tavyra.svg · public/og-tavyra.png",
  },
  {
    asset: "External image URLs",
    required: "None permitted",
    status: "pass",
    author: ORIGINAL_AUTHOR,
    method: "Zero external image references in the application — all visuals are inline SVG, CSS or WebGL",
    licence: "n/a",
    ownership: "n/a",
    source: "verified by portal asset audit (documentation.test / design-system.test)",
  },
];
