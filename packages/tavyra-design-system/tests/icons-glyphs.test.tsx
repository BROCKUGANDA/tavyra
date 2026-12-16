import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ICONS, ICON_CATEGORIES, ICON_COUNT, ICON_SIZES, TavyraIcon } from "@tavyra/icons";
import { AGENT_GLYPHS, GLYPH_MORPHOLOGY, GLYPHS, RelayGlyph } from "@tavyra/glyphs";

describe("TAVYRA icon system", () => {
  it("ships 76 icons across all 15 categories", () => {
    expect(ICON_COUNT).toBe(76);
    expect(ICON_SIZES).toEqual([16, 20, 24, 32, 48]);
    for (const category of ICON_CATEGORIES) {
      const inCategory = Object.values(ICONS).filter((icon) => icon.category === category);
      expect(inCategory.length, category).toBeGreaterThan(0);
    }
  });

  it("keeps stable kebab-case ids and non-empty labels", () => {
    for (const [id, meta] of Object.entries(ICONS)) {
      expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)+$/);
      expect(meta.label.length).toBeGreaterThan(0);
      expect(meta.category).toBeTruthy();
    }
  });

  it("renders every icon with viewBox, currentColor, aria-hidden and focusable=false", () => {
    for (const id of Object.keys(ICONS)) {
      const html = renderToStaticMarkup(createElement(TavyraIcon, { name: id }));
      expect(html, id).toContain('viewBox="0 0 24 24"');
      expect(html, id).toContain('stroke="currentColor"');
      expect(html, id).toContain('aria-hidden="true"');
      expect(html, id).toContain('focusable="false"');
    }
  });

  it("supports the five sanctioned pixel sizes", () => {
    for (const size of ICON_SIZES) {
      const html = renderToStaticMarkup(createElement(TavyraIcon, { name: "nav-compass", size }));
      expect(html).toContain(`width="${size}"`);
      expect(html).toContain(`height="${size}"`);
    }
  });

  it("applies optical stroke compensation (2px at 16, 1.75px otherwise)", () => {
    const small = renderToStaticMarkup(createElement(TavyraIcon, { name: "nav-compass", size: 16 }));
    const regular = renderToStaticMarkup(createElement(TavyraIcon, { name: "nav-compass", size: 24 }));
    expect(small).toMatch(/<g[^>]*stroke-width="2"/);
    expect(regular).toMatch(/<g[^>]*stroke-width="1.75"/);
  });

  it("switches to role=img + aria-label when labelled", () => {
    const html = renderToStaticMarkup(createElement(TavyraIcon, { name: "nav-compass", label: "Navigate to map" }));
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Navigate to map"');
    expect(html).not.toContain('aria-hidden="true"');
  });
});

describe("TAVYRA Relay Glyph system", () => {
  it("ships 24 glyphs (17 core + 7 agent) with unique ids and complete metadata", () => {
    expect(GLYPHS).toHaveLength(24);
    expect(GLYPHS.filter((g) => g.family === "core")).toHaveLength(17);
    expect(GLYPHS.filter((g) => g.family === "agent")).toHaveLength(7);
    expect(AGENT_GLYPHS).toHaveLength(7);
    expect(new Set(GLYPHS.map((g) => g.id)).size).toBe(24);
    const requiredCore = ["trust-seal", "jurisdiction-gate", "infra-spine", "chain-anchor", "org-constellation"];
    for (const id of requiredCore) expect(GLYPHS.find((g) => g.id === id), id).toBeDefined();
    for (const g of GLYPHS) {
      expect(g.meaning.length, g.id).toBeGreaterThan(5);
      expect(g.construction.length, g.id).toBeGreaterThan(5);
    }
  });

  it("renders every glyph in the 48-grid with animation hooks", () => {
    for (const g of GLYPHS) {
      const plain = renderToStaticMarkup(createElement(RelayGlyph, { glyph: g.id }));
      expect(plain, g.id).toContain('viewBox="0 0 48 48"');
      const animated = renderToStaticMarkup(createElement(RelayGlyph, { glyph: g.id, animated: true }));
      expect(animated, g.id).toContain("tvy-glyph-animated");
      expect(animated, g.id).toContain("data-anim=");
    }
    const labelled = renderToStaticMarkup(createElement(RelayGlyph, { glyph: "relay-core", label: "Relay" }));
    expect(labelled).toContain('role="img"');
    expect(labelled).toContain('aria-label="Relay"');
  });

  it("exposes 3D morphology reference data for every glyph", () => {
    for (const g of GLYPHS) {
      const profile = GLYPH_MORPHOLOGY[g.id];
      expect(profile, g.id).toBeDefined();
      expect(profile.rings.length, g.id).toBeGreaterThan(0);
      expect(profile.nodes.length, g.id).toBeGreaterThan(0);
      for (const n of [...profile.rings, ...profile.nodes]) expect(n).toBeGreaterThan(0);
    }
    expect(Object.keys(GLYPH_MORPHOLOGY)).toHaveLength(24);
  });
});
