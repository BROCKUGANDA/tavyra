#!/usr/bin/env node
/**
 * TAVYRA design-token build engine.
 * Canonical DTCG token sources -> generated CSS variables, TypeScript constants
 * and a WCAG 2.2 contrast audit across all three themes.
 *
 * Outputs:
 *   packages/tavyra-design-system/generated/tokens.css
 *   packages/tavyra-design-system/generated/tokens.ts
 *   docs/CONTRAST_AUDIT.md
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DS = resolve(ROOT, "packages/tavyra-design-system");
const TOKENS = resolve(DS, "tokens");
const OUT = resolve(DS, "generated");

const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const primitives = read(resolve(TOKENS, "primitives.json"));
const component = read(resolve(TOKENS, "component.json"));
const semanticCatalogue = read(resolve(TOKENS, "semantic.json"));
const themes = {
  abyss: read(resolve(TOKENS, "themes/abyss.json")),
  porcelain: read(resolve(TOKENS, "themes/porcelain.json")),
  obsidian: read(resolve(TOKENS, "themes/obsidian.json")),
};

/* ---------------------------------- utils --------------------------------- */

/** Flatten a DTCG tree to { "dot.path": value }. Leaves may be $value objects or bare strings/numbers. */
function flatten(node, prefix = "", out = {}) {
  for (const [key, val] of Object.entries(node)) {
    if (key.startsWith("$")) continue;
    const path = prefix ? `${prefix}.${key}` : key;
    if (val && typeof val === "object" && !Array.isArray(val)) {
      if ("$value" in val) out[path] = val;
      else flatten(val, path, out);
    } else {
      out[path] = { $value: val };
    }
  }
  return out;
}

/** Resolve {ref} values against a lookup of dot paths. */
function resolveRefs(flat, lookup) {
  const out = {};
  const resolveVal = (v, stack = new Set()) => {
    if (typeof v === "string") {
      // Full-string alias: preserve resolved type (arrays/objects)
      const full = v.match(/^\{([^{}]+)\}$/);
      if (full) {
        if (stack.has(full[1])) throw new Error(`Circular token ref: ${full[1]}`);
        if (!(full[1] in lookup)) throw new Error(`Unknown token ref: ${full[1]}`);
        stack.add(full[1]);
        return resolveVal(lookup[full[1]].$value ?? lookup[full[1]], stack);
      }
      // Inline aliases inside strings: "{space.1} {space.2}" -> "4px 8px"
      return v.replace(/\{([^}]+)\}/g, (whole, ref) => {
        if (!(ref in lookup)) throw new Error(`Unknown token ref: ${ref}`);
        const resolved = lookup[ref].$value ?? lookup[ref];
        if (typeof resolved !== "string" && typeof resolved !== "number") return whole;
        return String(resolved);
      });
    }
    if (Array.isArray(v)) return v.map((x) => resolveVal(x, stack));
    if (v && typeof v === "object") {
      const o = {};
      for (const [k, x] of Object.entries(v)) o[k] = resolveVal(x, stack);
      return o;
    }
    return v;
  };
  for (const [path, def] of Object.entries(flat)) out[path] = { ...def, $value: resolveVal(def.$value) };
  return out;
}

const primitiveFlat = flatten(primitives);
const componentFlat = flatten(component);
const componentResolved = resolveRefs(componentFlat, { ...primitiveFlat, ...componentFlat });

/* ------------------------------ colour science ---------------------------- */

function hexToRgb(hex) {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}
function srgbToLinear(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}
function luminance(rgb) {
  const [r, g, b] = rgb;
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}
function parseColor(value) {
  value = value.trim();
  if (value.startsWith("#")) return { rgb: hexToRgb(value), alpha: 1 };
  const m = value.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const parts = m[1].split(",").map((s) => parseFloat(s.trim()));
    return { rgb: [parts[0], parts[1], parts[2]], alpha: parts[3] ?? 1 };
  }
  return { rgb: [0, 0, 0], alpha: 1 };
}
/** Composite a (possibly translucent) colour over a background colour. */
function composite(fg, bg) {
  const a = fg.alpha;
  if (a >= 1) return fg.rgb;
  return fg.rgb.map((c, i) => Math.round(c * a + bg.rgb[i] * (1 - a)));
}
/** Composite fg over an opaque bg colour (both may be rgba; bg falls back over white). */
function contrast(valueFg, valueBg) {
  const fg = parseColor(valueFg);
  const bg = parseColor(valueBg);
  const bgRgb = bg.alpha < 1 ? composite(bg, { rgb: [255, 255, 255], alpha: 1 }) : bg.rgb;
  const fgRgb = composite(fg, { rgb: bgRgb, alpha: 1 });
  const l1 = luminance(fgRgb);
  const l2 = luminance(bgRgb);
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

/* ------------------------------ theme emission ---------------------------- */

const cssVarName = (path) => `--tvy-${path.replace(/\./g, "-").toLowerCase()}`;
const tsConstName = (path) => path.replace(/\./g, "_").replace(/^([a-z])/, (m) => m.toUpperCase());

function themeVars(theme) {
  const vars = {};
  for (const [path, def] of Object.entries(flatten(theme))) vars[cssVarName(path)] = def.$value;
  return vars;
}

// Primitive layer is shared across themes; semantic layers differ per theme.
const primitiveVars = {};
for (const [path, def] of Object.entries(primitiveFlat)) {
  const v = def.$value;
  if (v && typeof v === "object" && !Array.isArray(v)) {
    // shadow objects -> css box-shadow
    primitiveVars[cssVarName(path)] = `${v.offsetX} ${v.offsetY} ${v.blur} ${v.spread} ${v.color}`;
  } else if (Array.isArray(v)) {
    primitiveVars[cssVarName(path)] = `cubic-bezier(${v.join(", ")})`;
  } else {
    primitiveVars[cssVarName(path)] = v;
  }
}

const componentVars = {};
for (const [path, def] of Object.entries(componentResolved)) {
  componentVars[cssVarName(`comp.${path}`)] = def.$value;
}

const themeBlocks = Object.fromEntries(Object.entries(themes).map(([name, t]) => [name, themeVars(t)]));

/* --------------------------------- CSS out -------------------------------- */

let css = `/* ============================================================
   TAVYRA DESIGN SYSTEM — GENERATED TOKENS. DO NOT EDIT BY HAND.
   Source of truth: packages/tavyra-design-system/tokens/*.json
   Regenerate: node scripts/build-tokens.mjs
   ============================================================ */

:root {
  /* Primitive layer (shared) */
`;

for (const [name, value] of Object.entries(primitiveVars)) css += `  ${name}: ${value};\n`;
css += `\n  /* Component layer (resolved) */\n`;
for (const [name, value] of Object.entries(componentVars)) css += `  ${name}: ${value};\n`;

css += `\n  /* Semantic layer — default theme: ABYSS */\n`;
for (const [name, value] of Object.entries(themeBlocks.abyss)) css += `  ${name}: ${value};\n`;
css += `}\n`;

for (const theme of ["porcelain", "obsidian"]) {
  css += `\n[data-theme="${theme}"] {\n`;
  for (const [name, value] of Object.entries(themeBlocks[theme])) css += `  ${name}: ${value};\n`;
  css += `}\n`;
}

mkdirSync(OUT, { recursive: true });
writeFileSync(resolve(OUT, "tokens.css"), css);

/* --------------------------------- TS out --------------------------------- */

const tsTheme = (name) => {
  const vars = themeBlocks[name];
  return `  ${name}: {
${Object.entries(vars).map(([k, v]) => `    "${k.replace("--tvy-", "")}": "${v}"`).join(",\n")}
  }`;
};

let ts = `/* TAVYRA DESIGN SYSTEM — GENERATED. DO NOT EDIT BY HAND. */
export type TavyraThemeName = "abyss" | "porcelain" | "obsidian";

export const PRIMITIVES = {
${Object.entries(primitiveVars).map(([k, v]) => `  "${k.replace("--tvy-", "")}": "${v}"`).join(",\n")}
} as const;

export const COMPONENT_TOKENS = {
${Object.entries(componentVars).map(([k, v]) => `  "${k.replace("--tvy-", "")}": "${v}"`).join(",\n")}
} as const;

export const THEMES: Record<TavyraThemeName, Record<string, string>> = {
${tsTheme("abyss")},
${tsTheme("porcelain")},
${tsTheme("obsidian")}
};

export const THEME_NAMES: TavyraThemeName[] = ["abyss", "porcelain", "obsidian"];
`;

// Semantic role catalogue as typed docs (role names per group)
ts += `\nexport const SEMANTIC_ROLES = ${JSON.stringify(semanticCatalogue.color, null, 2)} as const;\n`;
writeFileSync(resolve(OUT, "tokens.ts"), ts);

/* ------------------------------ contrast audit ---------------------------- */

const PAIRS = [
  ["color.text.primary", "color.surface.panel", 4.5, "Body text on panels"],
  ["color.text.primary", "color.surface.canvas", 4.5, "Body text on canvas"],
  ["color.text.secondary", "color.surface.panel", 4.5, "Secondary text on panels"],
  ["color.text.muted", "color.surface.panel", 4.5, "Muted text on panels"],
  ["color.text.muted", "color.surface.canvas", 4.5, "Muted text on canvas"],
  ["color.text.onAccent", "color.action.primary", 4.5, "Text on primary action fill"],
  ["color.text.link", "color.surface.panel", 4.5, "Link text on panels"],
  ["color.status.successFg", "color.status.successBg", 4.5, "Success text on quiet success"],
  ["color.status.warningFg", "color.status.warningBg", 4.5, "Warning text on quiet warning"],
  ["color.status.dangerFg", "color.status.dangerBg", 4.5, "Danger text on quiet danger"],
  ["color.status.infoFg", "color.status.infoBg", 4.5, "Info text on quiet info"],
  ["color.status.successFg", "color.surface.panel", 4.5, "Success text on panel"],
  ["color.status.warningFg", "color.surface.panel", 4.5, "Warning text on panel"],
  ["color.status.dangerFg", "color.surface.panel", 4.5, "Danger text on panel"],
  ["color.status.infoFg", "color.surface.panel", 4.5, "Info text on panel"],
  ["color.chart.series1", "color.surface.canvas", 3.0, "Chart series 1 on canvas"],
  ["color.chart.series2", "color.surface.canvas", 3.0, "Chart series 2 on canvas"],
  ["color.chart.series3", "color.surface.canvas", 3.0, "Chart series 3 on canvas"],
  ["color.chart.series4", "color.surface.canvas", 3.0, "Chart series 4 on canvas"],
  ["color.chart.series5", "color.surface.canvas", 3.0, "Chart series 5 on canvas"],
  ["color.chart.series6", "color.surface.canvas", 3.0, "Chart series 6 on canvas"],
  ["color.chart.series7", "color.surface.canvas", 3.0, "Chart series 7 on canvas"],
  ["color.chart.series8", "color.surface.canvas", 3.0, "Chart series 8 on canvas"],
  ["color.action.primary", "color.surface.panel", 3.0, "Primary action fill on panel (non-text)"],
  ["color.focus.ring", "color.surface.panel", 3.0, "Focus ring on panel (non-text)"],
  ["color.border.default", "color.surface.panel", 1.5, "Decorative default border on panel"],
  ["color.border.strong", "color.surface.sunken", 3.0, "Interactive control boundary on sunken fill (non-text)"],
  ["color.signal.incoming", "color.surface.canvas", 3.0, "Incoming signal on canvas"],
  ["color.signal.verified", "color.surface.canvas", 3.0, "Verified signal on canvas"],
];

const rgbToCss = (rgb) => `rgb(${rgb.map((c) => Math.round(c)).join(",")})`;

let report = `# TAVYRA Contrast Audit — WCAG 2.2 AA\n\nGenerated by \`scripts/build-tokens.mjs\`. Ratios use the WCAG relative-luminance formula. Translucent (quiet) backgrounds are composited over \`color.surface.panel\` of the same theme before evaluation — the way they actually render.\n\n`;
const failures = [];
for (const [themeName, vars] of Object.entries(themeBlocks)) {
  const panelRgb = parseColor(vars[cssVarName("color.surface.panel")]).rgb;
  report += `## Theme: ${themes[themeName].$name}\n\n| Foreground | Background | Ratio | Required | Result | Pair |\n|---|---|---:|---:|---|---|\n`;
  for (const [fg, bg, req, label] of PAIRS) {
    const fgV = vars[cssVarName(fg)];
    const bgV = vars[cssVarName(bg)];
    if (!fgV || !bgV) {
      failures.push(`${themeName}: missing token for ${label}`);
      report += `| ${fg} | ${bg} | — | ${req} | FAIL (missing) | ${label} |\n`;
      continue;
    }
    const bgParsed = parseColor(bgV);
    const bgEffective = bgParsed.alpha < 1 ? rgbToCss(composite(bgParsed, { rgb: panelRgb, alpha: 1 })) : bgV;
    const ratio = contrast(fgV, bgEffective);
    const ok = ratio >= req;
    if (!ok) failures.push(`${themeName}: ${label} — ${ratio.toFixed(2)} < ${req}`);
    report += `| \`${fg}\` | \`${bg}\` | ${ratio.toFixed(2)} | ${req} | ${ok ? "PASS" : "FAIL"} | ${label} |\n`;
  }
  report += `\n`;
}
report += `**Result: ${failures.length === 0 ? "ALL PAIRS PASS WCAG 2.2 AA" : failures.length + " FAILURES"}**\n`;
if (failures.length) report += `\n${failures.map((f) => `- ${f}`).join("\n")}\n`;

mkdirSync(resolve(ROOT, "docs"), { recursive: true });
writeFileSync(resolve(ROOT, "docs/CONTRAST_AUDIT.md"), report);

console.log("tokens.css + tokens.ts generated.");
console.log(report.split("\n").filter((l) => l.startsWith("**Result")).join(""));
if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
