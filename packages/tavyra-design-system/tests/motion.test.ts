import { describe, expect, it } from "vitest";
import { DURATION, EASING, RELAY_MOTION, patterns } from "@tavyra/motion";
import { PRIMITIVES } from "@tavyra/generated/tokens";

const REQUIRED_PRESETS = [
  "buttonPress", "hoverLift", "toggle", "focus", "tooltip",
  "panelIn", "modal", "drawer", "accordion", "menu", "tabs", "toast", "commandPalette", "contextualPanel",
  "route", "workspaceShift",
  "counter", "graphUpdate", "progress", "liveEvent", "listItemArrival",
  "agentActivation", "stageAdvance", "toolExecution", "approvalGate", "agentComplete", "agentFailure",
  "globeRotation", "nodeFocus", "cameraMove", "networkExpand", "topographicShift",
] as const;

function collectDurations(node: unknown, out: number[] = []): number[] {
  if (Array.isArray(node)) {
    for (const item of node) collectDurations(item, out);
  } else if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node)) {
      if (key === "duration" && typeof value === "number") out.push(value);
      else collectDurations(value, out);
    }
  }
  return out;
}

describe("TAVYRA motion engine", () => {
  it("derives durations from the canonical generated tokens", () => {
    for (const name of ["instant", "micro", "short", "standard", "long", "immersive"] as const) {
      const expected = Number.parseInt(PRIMITIVES[`motion-duration-${name}`], 10) / 1000;
      expect(DURATION[name], name).toBe(expected);
    }
  });

  it("derives easing curves from the canonical generated tokens", () => {
    for (const name of ["standard", "enter", "exit", "emphasized", "settle", "data", "camera"] as const) {
      const raw = PRIMITIVES[`motion-easing-${name}`];
      const nums = raw.replace(/^cubic-bezier\(/, "").replace(/\)$/, "").split(",").map(Number);
      expect([...EASING[name]], name).toEqual(nums);
    }
  });

  it("exposes every sanctioned preset named in the directive", () => {
    for (const key of REQUIRED_PRESETS) {
      expect(typeof patterns[key], key).toBe("function");
    }
  });

  it.each(REQUIRED_PRESETS)("preset %s yields zero duration when motion is disabled and positive when enabled", (key) => {
    const fn = patterns[key] as (enabled: boolean) => unknown;
    const disabled = collectDurations(fn(false));
    const enabled = collectDurations(fn(true));
    expect(disabled.length, `${key}: has durations`).toBeGreaterThan(0);
    for (const d of disabled) expect(d, `${key}: disabled duration`).toBe(0);
    expect(enabled.some((d) => d > 0), `${key}: enabled duration > 0`).toBe(true);
  });

  it("exposes RELAY_MOTION constants derived from presets", () => {
    expect(RELAY_MOTION.rotationRadPerSec).toBeGreaterThan(0);
    expect(RELAY_MOTION.nodeFocus).toEqual(patterns.nodeFocus(true));
    expect(RELAY_MOTION.globeRotation).toEqual(patterns.globeRotation(true));
    expect(RELAY_MOTION.cameraMove).toEqual(patterns.cameraMove(true));
    expect(RELAY_MOTION.networkExpand).toEqual(patterns.networkExpand(true));
    expect(RELAY_MOTION.topographicShift).toEqual(patterns.topographicShift(true));
  });
});
