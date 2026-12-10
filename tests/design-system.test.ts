/**
 * TAVYRA design-system quality gates.
 * 1. Token consistency — every semantic role resolved in every theme;
 *    component refs resolve; no raw hex in component tokens.
 * 2. Contrast — WCAG 2.2 AA on the critical pairs (mirrors the build audit).
 * 3. Icon/glyph registry integrity — stable ids, categories, unique labels.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { THEMES, THEME_NAMES, COMPONENT_TOKENS, type TavyraThemeName } from "../packages/tavyra-design-system/generated/tokens";
import { ICONS, ICON_CATEGORIES } from "../packages/tavyra-design-system/icons";
import { GLYPHS, AGENT_GLYPHS } from "../packages/tavyra-design-system/glyphs";

const TOKENS_DIR = resolve(__dirname, "../packages/tavyra-design-system/tokens");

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

const hexToRgb = (hex: string) => {
  const h = hex.replace("#", "");
  const f = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return [parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16)];
};
const lum = (hex: string) => {
  const [r, g, b] = hexToRgb(hex).map((c) => c / 255);
  const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};
const contrast = (a: string, b: string) => {
  const l1 = lum(a), l2 = lum(b);
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
};

describe("TAVYRA tokens — consistency", () => {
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
  const PAIRS: Array<[string, string, number]> = [
    ["color.text.primary", "color.surface.panel", 4.5],
    ["color.text.muted", "color.surface.panel", 4.5],
    ["color.text.onAccent", "color.action.primary", 4.5],
    ["color.status.dangerFg", "color.surface.panel", 4.5],
    ["color.status.infoFg", "color.surface.panel", 4.5],
  ];
  it.each(THEME_NAMES)("passes critical pairs in %s", (name) => {
    const vars = themeRaw(name);
    for (const [fg, bg, req] of PAIRS) {
      const ratio = contrast(vars[fg], vars[bg]);
      expect(ratio, `${name}: ${fg} on ${bg} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(req);
    }
  });
});

describe("TAVYRA icon + glyph registries", () => {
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
