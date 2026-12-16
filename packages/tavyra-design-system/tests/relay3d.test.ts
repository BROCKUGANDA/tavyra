import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FRAME_BUDGET, FrameBudgetMonitor, RelayStaticFallback, disposeScene } from "@tavyra/3d/relay3d";
import { buildRelayGeometry, latLonToVec3 } from "@tavyra/3d/geometry";
import type { RelayLink, RelayNode } from "@tavyra/3d/contracts";
import { projectEquirectangular } from "@tavyra/maps/projection";

/**
 * Frame-budget auto-degrade (F10): the monitor is a pure accumulator so its
 * behaviour is testable without WebGL. Contract:
 *  - warm-up frames never trigger (shader compile hitch ≠ slow device);
 *  - a full window of slow frames (>33ms mean) trips once, permanently;
 *  - healthy 60fps and borderline 30fps streams never trip;
 *  - garbage deltas (0/NaN/negative — tab-switch artefacts) are ignored.
 */
function feed(monitor: FrameBudgetMonitor, frames: number, deltaSeconds: number): boolean {
  let verdict = false;
  for (let i = 0; i < frames; i++) verdict = monitor.observe(deltaSeconds);
  return verdict;
}

describe("FrameBudgetMonitor", () => {
  it("does not trip during warm-up even at pathological frame times", () => {
    const m = new FrameBudgetMonitor();
    expect(feed(m, FRAME_BUDGET.WARMUP_FRAMES, 0.5)).toBe(false);
    expect(m.isOverBudget).toBe(false);
  });

  it("trips after one full slow window past warm-up", () => {
    const m = new FrameBudgetMonitor();
    feed(m, FRAME_BUDGET.WARMUP_FRAMES, 0.016);
    expect(feed(m, FRAME_BUDGET.WINDOW_FRAMES - 1, 0.05)).toBe(false);
    expect(m.observe(0.05)).toBe(true);
    expect(m.isOverBudget).toBe(true);
  });

  it("stays tripped (one-way) even if frames recover", () => {
    const m = new FrameBudgetMonitor();
    feed(m, FRAME_BUDGET.WARMUP_FRAMES + FRAME_BUDGET.WINDOW_FRAMES, 0.05);
    expect(m.isOverBudget).toBe(true);
    expect(feed(m, FRAME_BUDGET.WINDOW_FRAMES * 2, 0.016)).toBe(true);
  });

  it("never trips on a healthy 60fps stream", () => {
    const m = new FrameBudgetMonitor();
    expect(feed(m, 600, 1 / 60)).toBe(false);
  });

  it("never trips at exactly the budget boundary mean", () => {
    const m = new FrameBudgetMonitor();
    feed(m, FRAME_BUDGET.WARMUP_FRAMES, 0.016);
    // 33ms mean == budget; the rule is strictly greater-than.
    expect(feed(m, FRAME_BUDGET.WINDOW_FRAMES * 3, FRAME_BUDGET.BUDGET_MS / 1000)).toBe(false);
  });

  it("ignores garbage deltas (0, NaN, negative, Infinity)", () => {
    const m = new FrameBudgetMonitor();
    for (const bad of [0, Number.NaN, -1, Number.POSITIVE_INFINITY]) {
      expect(m.observe(bad)).toBe(false);
    }
    expect(m.isOverBudget).toBe(false);
    feed(m, FRAME_BUDGET.WARMUP_FRAMES, 0.016);
    expect(feed(m, FRAME_BUDGET.WINDOW_FRAMES, 0.05)).toBe(true);
  });
});

const NODES: RelayNode[] = [
  { id: "a", label: "Alpha", kind: "incident", lat: 0.32, lon: 32.63, weight: 0.8 },
  { id: "b", label: "Beta", kind: "verified", lat: 25.27, lon: 55.32, weight: 0.5 },
  { id: "c", label: "Gamma", kind: "organization", lat: -12.5, lon: -45.2 },
];
const LINKS: RelayLink[] = [
  { id: "ab", from: "a", to: "b", kind: "route" },
  { id: "missing", from: "a", to: "ghost", kind: "proof" },
  { id: "bc", from: "b", to: "c", kind: "evidence" },
];

describe("buildRelayGeometry", () => {
  it("places every node on the outer sphere radius", () => {
    const geometry = buildRelayGeometry(NODES, LINKS, 1);
    for (const node of NODES) {
      const p = geometry.positions[node.id];
      expect(p).toBeDefined();
      expect(Math.hypot(...p)).toBeCloseTo(1.02, 6);
    }
    const direct = latLonToVec3(0.32, 32.63, 1.02);
    expect(geometry.positions.a[0]).toBeCloseTo(direct[0], 9);
    expect(geometry.positions.a[1]).toBeCloseTo(direct[1], 9);
    expect(geometry.positions.a[2]).toBeCloseTo(direct[2], 9);
  });

  it("builds arcs only for links whose endpoints exist", () => {
    const geometry = buildRelayGeometry(NODES, LINKS, 1);
    expect(geometry.arcs.map((a) => a.id)).toEqual(["ab", "bc"]);
    for (const arc of geometry.arcs) {
      expect(Math.hypot(...arc.start)).toBeCloseTo(1.01, 6);
      expect(Math.hypot(...arc.end)).toBeCloseTo(1.01, 6);
    }
  });

  it("is deterministic for identical inputs", () => {
    const a = buildRelayGeometry(NODES, LINKS, 1);
    const b = buildRelayGeometry(NODES, LINKS, 1);
    expect(a).toEqual(b);
  });
});

describe("disposeScene", () => {
  it("disposes every geometry and material, including when one throws", () => {
    const calls: string[] = [];
    const geometries = [
      { dispose: () => calls.push("geo-1") },
      { dispose: () => { calls.push("geo-2"); throw new Error("already gone"); } },
    ];
    const materials = [
      null,
      undefined,
      { dispose: () => calls.push("mat-1") },
      { dispose: () => { calls.push("mat-2"); throw new Error("context lost"); } },
    ];
    expect(() => disposeScene(geometries, materials)).not.toThrow();
    expect(calls).toEqual(["geo-1", "geo-2", "mat-1", "mat-2"]);
  });

  it("keeps the unmount-disposal contract in source and avoids simulated activity", () => {
    const file = readFileSync(resolve(__dirname, "../3d/relay3d.tsx"), "utf8");
    expect(file).toContain("disposeScene");
    expect(file).toContain("gl.dispose");
    expect(file).not.toMatch(/Math\.random\(/);
    expect(file).not.toContain("setInterval(");
  });
});

describe("maps projection + static fallback", () => {
  it("projects the origin to the padded centre", () => {
    expect(projectEquirectangular(0, 0, 560, 300)).toEqual({ x: 280, y: 150 });
  });

  it("renders the data-grounded static SVG fallback", () => {
    const html = renderToStaticMarkup(createElement(RelayStaticFallback, { nodes: NODES, links: LINKS }));
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Static relay diagram of the loaded dataset"');
    expect(html).toContain("<svg");
  });
});
