import { describe, expect, it } from "vitest";
import { FRAME_BUDGET, FrameBudgetMonitor } from "@/ds/relay3d";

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
    // And the monitor still works afterwards.
    feed(m, FRAME_BUDGET.WARMUP_FRAMES, 0.016);
    expect(feed(m, FRAME_BUDGET.WINDOW_FRAMES, 0.05)).toBe(true);
  });
});
