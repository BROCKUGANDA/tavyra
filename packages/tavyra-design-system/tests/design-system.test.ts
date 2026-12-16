/**
 * TAVYRA design-system quality gates.
 * 1. Token consistency — every semantic role resolved in every theme;
 *    component refs resolve; no raw hex in component tokens.
 * 2. Contrast — WCAG 2.2 AA on the critical pairs (mirrors the build audit).
 * 3. Icon/glyph registry integrity — stable ids, categories, unique labels.
 */
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { THEMES, THEME_NAMES, COMPONENT_TOKENS, type TavyraThemeName } from "../generated/tokens";
import { ICONS, ICON_CATEGORIES } from "../icons";
import { GLYPHS, AGENT_GLYPHS } from "../glyphs";

const TOKENS_DIR = resolve(__dirname, "../tokens");

function flatten(node: unknown, prefix = "", out: Record<string, unknown> = {}) {
  for (const [key, val] of Object.entries(node as Record<string, unknown>)) {
    if (key.startsWith("$")) continue;
    const path = prefix ? `${prefix}.${key}` : key;
    if (val && typeof val === "object" && !Array.isArray(val) && "$value" in (val as object)) {
      out[path] = (val as { $value: unknown }).$value;
    } else if (val && typeof val === "object" && !Array.isArray(val)) {
      flatten(val, path, out);
    } else {
      out[path] = val;
    }
  }
  return out;
}

function themeRaw(name: TavyraThemeName): Record<string, string> {
  const raw = JSON.parse(readFileSync(resolve(TOKENS_DIR, `themes/${name}.json`), "utf8"));
  return Object.fromEntries(Object.entries(flatten(raw)).map(([k, v]) => [k, String(v)]));
}

const hexToRgb = (hex: string): [number, number, number] => {
  const h = hex.replace("#", "");
  const f = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return [parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16)];
};
function parseColor(value: string): { rgb: [number, number, number]; alpha: number } {
  const v = value.trim();
  if (v.startsWith("#")) return { rgb: hexToRgb(v), alpha: 1 };
  const m = v.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const parts = m[1].split(",").map((n) => parseFloat(n.trim()));
    return { rgb: [parts[0], parts[1], parts[2]], alpha: parts[3] ?? 1 };
  }
  throw new Error(`Unparseable colour: ${value}`);
}
function composite(fg: { rgb: [number, number, number]; alpha: number }, bg: [number, number, number]): [number, number, number] {
  if (fg.alpha >= 1) return fg.rgb;
  return [0, 1, 2].map((i) => Math.round(fg.rgb[i] * fg.alpha + bg[i] * (1 - fg.alpha))) as [number, number, number];
}
const lum = (rgb: [number, number, number]) => {
  const [r, g, b] = rgb.map((c) => c / 255);
  const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};
/** WCAG ratio with translucent colours composited the way they render (over the opaque surface panel). */
const contrast = (fgValue: string, bgValue: string, panelValue: string) => {
  const panel = hexToRgb(panelValue);
  const bg = parseColor(bgValue);
  const bgRgb = bg.alpha < 1 ? composite(bg, panel) : bg.rgb;
  const fg = parseColor(fgValue);
  const fgRgb = composite(fg, bgRgb);
  const l1 = lum(fgRgb), l2 = lum(bgRgb);
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
};

describe("TAVYRA tokens — consistency", () => {
  const TOKEN_FILES: Array<{ file: string; requireType: boolean }> = [
    { file: "primitives.json", requireType: true },
    { file: "component.json", requireType: false },
    { file: "themes/abyss.json", requireType: true },
    { file: "themes/porcelain.json", requireType: true },
    { file: "themes/obsidian.json", requireType: true },
  ];

  it("uses DTCG leaf format ($value everywhere, $type where required)", () => {
    for (const { file, requireType } of TOKEN_FILES) {
      const raw = JSON.parse(readFileSync(resolve(TOKENS_DIR, file), "utf8"));
      let leaves = 0;
      const walk = (node: unknown) => {
        for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
          if (k.startsWith("$")) continue;
          if (v && typeof v === "object" && !Array.isArray(v)) {
            if ("$value" in v) {
              leaves += 1;
              expect(v, `${file}: leaf without $value`).toHaveProperty("$value");
              if (requireType && !("$type" in v && typeof v.$type === "string")) {
                throw new Error(`${file}: leaf without $type`);
              }
            } else {
              walk(v);
            }
          } else {
            throw new Error(`${file}: bare leaf ${k} is not DTCG ($value wrapped)`);
          }
        }
      };
      walk(raw);
      expect(leaves, `${file}: has leaves`).toBeGreaterThan(0);
    }
  });

  const REQUIRED_ROLES = [
    "color.brand.accent", "color.surface.canvas", "color.surface.panel", "color.surface.elevated",
    "color.text.primary", "color.text.secondary", "color.text.muted",
    "color.border.subtle", "color.border.default", "color.border.focus",
    "color.action.primary", "color.status.successFg", "color.status.warningFg",
    "color.status.dangerFg", "color.status.infoFg",
    "color.chart.series1", "color.map.land", "color.focus.ring", "color.selection.bg",
  ];

  it.each(THEME_NAMES)("resolves every semantic role in %s", (name) => {
    const vars = themeRaw(name);
    for (const role of REQUIRED_ROLES) {
      expect(vars[role], `${name}: ${role}`).toBeDefined();
    }
  });

  it("exposes matching generated CSS var sets across themes", () => {
    const keys = THEME_NAMES.map((n) => Object.keys(THEMES[n]).sort());
    expect(new Set(keys[0])).toEqual(new Set(keys[1]));
    expect(new Set(keys[1])).toEqual(new Set(keys[2]));
  });

  it("resolves all component token references", () => {
    const source = JSON.parse(readFileSync(resolve(TOKENS_DIR, "component.json"), "utf8"));
    const refs: string[] = [];
    const walk = (node: unknown, key?: string) => {
      if (typeof node === "string") {
        if (key === "$description") return; // refs in prose are not token aliases
        const m = node.match(/\{([^{}]+)\}/g);
        if (m) refs.push(...m.map((x) => x.slice(1, -1)));
      } else if (node && typeof node === "object") {
        Object.entries(node as Record<string, unknown>).forEach(([k, v]) => walk(v, k));
      }
    };
    walk(source);
    const lookup = { ...flatten(JSON.parse(readFileSync(resolve(TOKENS_DIR, "primitives.json"), "utf8"))), ...flatten(source) };
    for (const ref of refs) expect(lookup[ref], `ref ${ref}`).toBeDefined();
  });

  it("never uses raw hex in component tokens", () => {
    for (const v of Object.values(COMPONENT_TOKENS)) {
      expect(String(v).startsWith("#"), String(v)).toBe(false);
    }
  });

  it("does not regress the ABYSS brand palette", () => {
    expect(THEMES.abyss["color-brand-accent"]).toBe("#27D5BF");
    expect(THEMES.abyss["color-surface-canvas"]).toBe("#07151C");
  });
});

describe("TAVYRA tokens — WCAG 2.2 AA contrast", () => {
  const SURFACES = [
    "color.surface.canvas", "color.surface.workspace", "color.surface.panel",
    "color.surface.elevated", "color.surface.sunken",
  ];
  const TEXT_ROLES = [
    "color.text.primary", "color.text.secondary", "color.text.muted", "color.text.link", "color.text.mono",
    "color.brand.accentText",
    "color.status.successFg", "color.status.warningFg", "color.status.dangerFg", "color.status.infoFg",
  ];
  const NON_TEXT_ROLES = [
    "color.signal.incoming", "color.signal.correlated", "color.signal.verified",
    "color.signal.action", "color.signal.resolved", "color.signal.ai",
    ...Array.from({ length: 8 }, (_, i) => `color.chart.series${i + 1}`),
    "color.action.primary", "color.focus.ring",
  ];
  const PAIRS: Array<[string, string, number]> = [
    ...TEXT_ROLES.flatMap((fg) => SURFACES.map((bg): [string, string, number] => [fg, bg, 4.5])),
    ["color.text.onAccent", "color.action.primary", 4.5],
    ["color.status.successFg", "color.status.successBg", 4.5],
    ["color.status.warningFg", "color.status.warningBg", 4.5],
    ["color.status.dangerFg", "color.status.dangerBg", 4.5],
    ["color.status.infoFg", "color.status.infoBg", 4.5],
    ...NON_TEXT_ROLES.flatMap((fg) => SURFACES.map((bg): [string, string, number] => [fg, bg, 3.0])),
    ["color.border.strong", "color.surface.sunken", 3.0],
  ];
  it.each(THEME_NAMES)("passes the full contrast matrix in %s", (name) => {
    const vars = themeRaw(name);
    for (const [fg, bg, req] of PAIRS) {
      const ratio = contrast(vars[fg], vars[bg], vars["color.surface.panel"]);
      expect(ratio, `${name}: ${fg} on ${bg} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(req);
    }
  });
});

describe("TAVYRA textures, gradients and CSS wiring", () => {
  it("defines all five material treatments as token-driven CSS", () => {
    const css = readFileSync(resolve(__dirname, "../textures/materials.css"), "utf8");
    for (const cls of ["tvy-mat-ceramic", "tvy-mat-brushed", "tvy-mat-glass", "tvy-mat-atmos", "tvy-mat-carto"]) {
      expect(css, cls).toContain(`.${cls}`);
    }
    expect(css).not.toMatch(/#[0-9A-Fa-f]{6}\b/);
  });

  it("defines gradient utilities for every semantic gradient token", () => {
    const css = readFileSync(resolve(__dirname, "../textures/gradients.css"), "utf8");
    const classes = [...css.matchAll(/\.tvy-grad-([a-z]+)/g)].map((m) => m[1]);
    expect(classes).toHaveLength(10);
    for (const token of ["abyssMineral", "porcelainAtmosphere", "livingSignal", "relayResolution", "intelligenceField", "mineralDepth", "topographic", "verification", "networkFlow", "alertControlled"]) {
      expect(THEMES.abyss[`gradient-${token.toLowerCase()}`], token).toBeDefined();
    }
  });

  it("wires textures, gradients and keyframes into globals.css", () => {
    const globals = readFileSync(resolve(__dirname, "../../../src/app/globals.css"), "utf8");
    expect(globals).toContain("textures/materials.css");
    expect(globals).toContain("textures/gradients.css");
    expect(globals).toContain("motion/keyframes.css");
    const keyframes = readFileSync(resolve(__dirname, "../motion/keyframes.css"), "utf8");
    expect(keyframes).toContain("tvy-glyph-orbit");
    expect(keyframes).toContain("prefers-reduced-motion");
    expect(keyframes).toContain('[data-motion="off"]');
  });
});

describe("TAVYRA icon + glyph registries", () => {
  it("ships 76 icons and 24 glyphs", () => {
    expect(Object.keys(ICONS)).toHaveLength(76);
    expect(GLYPHS).toHaveLength(24);
  });
  it("categorizes every icon into the 15 sanctioned categories", () => {
    for (const icon of Object.values(ICONS)) {
      expect(ICON_CATEGORIES).toContain(icon.category);
    }
  });
  it("keeps icon ids stable and kebab-cased", () => {
    for (const id of Object.keys(ICONS)) {
      expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)+$/);
    }
  });
  it("defines all seven agent glyphs", () => {
    for (const agent of AGENT_GLYPHS) {
      expect(GLYPHS.find((g) => g.id === agent)).toBeDefined();
    }
  });
  it("documents meaning and construction for every glyph", () => {
    for (const g of GLYPHS) {
      expect(g.meaning.length).toBeGreaterThan(5);
      expect(g.construction.length).toBeGreaterThan(5);
    }
  });
});

describe("TAVYRA token discipline — no hardcoded hex outside the allowlist (DS §1)", () => {
  /**
   * Allowlist rationale:
   *  - packages/tavyra-design-system/3d/relay3d.tsx: GLSL uniforms read CSS
   *    vars at runtime; the one literal is the SSR fallback colour before
   *    the DOM exists.
   *  - src/lib/email.ts: standalone HTML email (no CSS vars available);
   *    constrained to the brand palette by the test below.
   */
  const ALLOWLIST: Record<string, true> = {
    "packages/tavyra-design-system/3d/relay3d.tsx": true,
    "src/lib/email.ts": true,
  };
  const EXCLUDED_DIRS: Record<string, true> = {
    generated: true,
    tests: true,
    brand: true,
    node_modules: true,
  };

  function* walk(dir: string): Generator<string> {
    for (const name of readdirSync(dir)) {
      const full = resolve(dir, name);
      if (statSync(full).isDirectory()) {
        if (!EXCLUDED_DIRS[name]) yield* walk(full);
      } else if (/\.(ts|tsx)$/.test(name)) {
        yield full;
      }
    }
  }

  it("finds no raw #RRGGBB literals in src/ or design-system runtime code outside the allowlist", () => {
    const root = resolve(__dirname, "../../..");
    const offenders: string[] = [];
    for (const dir of [resolve(root, "src"), resolve(__dirname, "..")]) {
      for (const file of walk(dir)) {
        const rel = file.slice(root.length + 1).replaceAll("\\", "/");
        if (ALLOWLIST[rel]) continue;
        const text = readFileSync(file, "utf8");
        if (/#[0-9A-Fa-f]{6}\b/.test(text)) offenders.push(rel);
      }
    }
    expect(offenders, `hardcoded hex in: ${offenders.join(", ")}`).toEqual([]);
  });

  it("constrains the email template to the brand palette", () => {
    const text = readFileSync(resolve(__dirname, "../../../src/lib/email.ts"), "utf8");
    const hexes = [...new Set(text.match(/#[0-9A-Fa-f]{6}\b/g) ?? [])];
    // Abyss canvas, Deep Current panel, Slate border, Relay Teal accent,
    // Porcelain text, Pure White, Soft Steel muted.
    const palette = new Set([
      "#07151C", "#0D2831", "#183B43", "#27D5BF", "#F4F2EB", "#FCFDFB", "#95A9B1",
    ]);
    for (const h of hexes) expect(palette.has(h.toUpperCase()), `email hex ${h}`).toBe(true);
  });

  it("keeps the Relay 3D unmount-disposal contract in source", () => {
    const text = readFileSync(resolve(__dirname, "../3d/relay3d.tsx"), "utf8");
    expect(text).toContain("disposeScene");
    expect(text).toContain("gl.dispose");
  });
});
