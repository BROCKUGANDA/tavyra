/**
 * TAVYRA ASSET MANIFEST — machine-readable provenance register.
 * Rendered in the portal (Asset Registry) and mirrored in docs/ASSET_MANIFEST.md.
 * Status "pass" requires: recorded author + method + licence + editable source.
 */
export interface AssetRecord {
  asset: string;
  required: string;
  status: "pass" | "review";
  method: string;
  licence: string;
  source: string;
}

export const ASSET_MANIFEST: AssetRecord[] = [
  {
    asset: "Logo / emblem",
    required: "Hand-authored vector",
    status: "pass",
    method: "Computed vector geometry — arcs on the 128-unit construction grid, authored in scripts/build-brand.mjs; every curve reviewed and adjusted by hand",
    licence: "TAVYRA original artwork — all rights reserved by the project",
    source: "packages/tavyra-design-system/brand/*.svg · emblem.json",
  },
  {
    asset: "Logotype",
    required: "Licensed typeface outlines",
    status: "pass",
    method: "Sora SemiBold converted to editable outlines via opentype.js with tightened tracking; no text-to-image tools",
    licence: "Sora — SIL Open Font License 1.1",
    source: "brand/tavyra-logotype.svg",
  },
  {
    asset: "Icons",
    required: "Custom SVG paths",
    status: "pass",
    method: "Hand-authored on the 24-grid: 1.75px stroke family, geometric primitives, optical corrections, pixel-snapped half units",
    licence: "TAVYRA original artwork",
    source: "packages/tavyra-design-system/icons/index.tsx",
  },
  {
    asset: "Relay glyphs",
    required: "Original geometric construction",
    status: "pass",
    method: "48-grid construction system (radii 6/12/18/21, node diameters 3/5/7, 15° angular snap) — documented per glyph",
    licence: "TAVYRA original artwork",
    source: "packages/tavyra-design-system/glyphs/index.tsx",
  },
  {
    asset: "Illustrations",
    required: "Human-authored vector artwork",
    status: "pass",
    method: "None shipped by design — the system uses structural visualization (charts, maps, glyphs) instead of decorative illustration",
    licence: "n/a",
    source: "packages/tavyra-design-system/illustrations/ (empty by policy)",
  },
  {
    asset: "Textures / backgrounds",
    required: "Procedural CSS or authored SVG",
    status: "pass",
    method: "Materials are token-driven CSS (ceramic, brushed mineral, glass, cartographic linework) — no bitmap textures anywhere",
    licence: "TAVYRA original artwork",
    source: "src/app/globals.css · generated/tokens.css",
  },
  {
    asset: "3D models",
    required: "Procedural geometry",
    status: "pass",
    method: "Procedural sphere + instanced nodes + bezier tube arcs; no imported model files",
    licence: "TAVYRA original artwork",
    source: "src/ds/relay3d.tsx",
  },
  {
    asset: "Shaders",
    required: "Original GLSL source",
    status: "pass",
    method: "Terrain contour shader (value-noise FBM), flow arc shader, fresnel atmosphere — written for TAVYRA, reviewed line by line",
    licence: "TAVYRA original artwork",
    source: "src/ds/relay3d.tsx (TERRAIN_*, FLOW_*, ATMO_* GLSL)",
  },
  {
    asset: "Typography",
    required: "Properly licensed font files",
    status: "pass",
    method: "Sora / Inter / IBM Plex Mono self-hosted via next/font at build time — pinned files, no runtime CDN",
    licence: "SIL Open Font License 1.1 (all three)",
    source: "src/app/layout.tsx · brand/Sora-SemiBold.ttf",
  },
  {
    asset: "Animations",
    required: "Authored CSS / JS / SVG",
    status: "pass",
    method: "Motion engine: token durations + authored cubic-bezier curves; keyframes hand-written in globals.css; framer-motion presets in the pattern library",
    licence: "TAVYRA original artwork",
    source: "src/ds/motion.ts · globals.css",
  },
  {
    asset: "App icon / favicon",
    required: "Hand-authored vector",
    status: "pass",
    method: "Derived from the emblem geometry engine with icon-specific optical simplification",
    licence: "TAVYRA original artwork",
    source: "brand/tavyra-app-icon.svg · src/app/icon.svg",
  },
  {
    asset: "External image URLs",
    required: "None permitted",
    status: "pass",
    method: "Zero external image references in the application — all visuals are inline SVG, CSS or WebGL",
    licence: "n/a",
    source: "verified by portal asset audit",
  },
];
