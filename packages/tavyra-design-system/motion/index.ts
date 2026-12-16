"use client";
/**
 * TAVYRA motion engine.
 * Durations and easing curves are derived from the canonical generated tokens
 * (tokens/primitives.json → motion.*); presets are the sanctioned patterns.
 * Every pattern has a purpose; none are decorative loops. Respects
 * prefers-reduced-motion and the user-controlled motion setting.
 */
import { useMemo } from "react";
import { PRIMITIVES } from "@tavyra/generated/tokens";
import { useTavyraPrefs } from "../theme";
import type { Transition, Variants } from "framer-motion";

/* ------------------------- token-derived raw values ------------------------- */

type DurationName = "instant" | "micro" | "short" | "standard" | "long" | "immersive";
const durationName = (name: DurationName): number => {
  const raw = PRIMITIVES[`motion-duration-${name}`];
  const ms = Number.parseInt(raw, 10);
  if (!Number.isFinite(ms)) throw new Error(`Missing motion duration token: motion.duration.${name}`);
  return ms / 1000;
};

export const DURATION = {
  instant: durationName("instant"),
  micro: durationName("micro"),
  short: durationName("short"),
  standard: durationName("standard"),
  long: durationName("long"),
  immersive: durationName("immersive"),
} as const;

type EasingName = "standard" | "enter" | "exit" | "emphasized" | "settle" | "data" | "camera";
type Bezier = readonly [number, number, number, number];
const easingName = (name: EasingName): Bezier => {
  const raw = PRIMITIVES[`motion-easing-${name}`];
  const m = raw.match(/^cubic-bezier\(([^)]+)\)$/);
  if (!m) throw new Error(`Missing motion easing token: motion.easing.${name}`);
  const parts = m[1].split(",").map((v) => Number.parseFloat(v.trim()));
  if (parts.length !== 4 || parts.some((v) => !Number.isFinite(v))) {
    throw new Error(`Malformed motion easing token: motion.easing.${name}`);
  }
  return [parts[0], parts[1], parts[2], parts[3]];
};

export const EASING = {
  standard: easingName("standard"),
  enter: easingName("enter"),
  exit: easingName("exit"),
  emphasized: easingName("emphasized"),
  settle: easingName("settle"),
  data: easingName("data"),
  camera: easingName("camera"),
} as const;

/* ------------------------- sanctioned pattern presets ----------------------- */

export const patterns = {
  /* Micro */
  buttonPress: (enabled: boolean): Transition => ({
    duration: enabled ? DURATION.instant : 0,
    ease: EASING.standard,
  }),
  hoverLift: (enabled: boolean): Transition => ({
    duration: enabled ? DURATION.micro : 0,
    ease: EASING.standard,
  }),
  toggle: (enabled: boolean): Transition => ({
    duration: enabled ? DURATION.micro : 0,
    ease: EASING.settle,
  }),
  focus: (enabled: boolean): Transition => ({
    duration: enabled ? DURATION.instant : 0,
    ease: EASING.enter,
  }),
  tooltip: (enabled: boolean): Transition => ({
    duration: enabled ? DURATION.instant : 0,
    ease: EASING.enter,
  }),

  /* Component */
  panelIn: (enabled: boolean): Variants => ({
    hidden: { opacity: 0, y: 8, scale: 0.99 },
    visible: { opacity: 1, y: 0, scale: 1, transition: { duration: enabled ? DURATION.standard : 0, ease: EASING.enter } },
    exit: { opacity: 0, y: 4, transition: { duration: enabled ? DURATION.short : 0, ease: EASING.exit } },
  }),
  modal: (enabled: boolean): Variants => ({
    hidden: { opacity: 0, scale: 0.97, y: 10 },
    visible: { opacity: 1, scale: 1, y: 0, transition: { duration: enabled ? DURATION.standard : 0, ease: EASING.enter } },
    exit: { opacity: 0, scale: 0.98, y: 6, transition: { duration: enabled ? DURATION.short : 0, ease: EASING.exit } },
  }),
  drawer: (enabled: boolean): Variants => ({
    hidden: { x: "-100%" },
    visible: { x: 0, transition: { duration: enabled ? DURATION.long : 0, ease: EASING.enter } },
    exit: { x: "-100%", transition: { duration: enabled ? DURATION.standard : 0, ease: EASING.exit } },
  }),
  accordion: (enabled: boolean): Transition => ({
    duration: enabled ? DURATION.standard : 0,
    ease: EASING.standard,
  }),
  menu: (enabled: boolean): Variants => ({
    hidden: { opacity: 0, y: -4, scale: 0.98 },
    visible: { opacity: 1, y: 0, scale: 1, transition: { duration: enabled ? DURATION.short : 0, ease: EASING.enter } },
    exit: { opacity: 0, y: -4, scale: 0.98, transition: { duration: enabled ? DURATION.micro : 0, ease: EASING.exit } },
  }),
  tabs: (enabled: boolean): Transition => ({
    duration: enabled ? DURATION.short : 0,
    ease: EASING.standard,
  }),
  toast: (enabled: boolean): Variants => ({
    hidden: { opacity: 0, y: 8 },
    visible: { opacity: 1, y: 0, transition: { duration: enabled ? DURATION.standard : 0, ease: EASING.enter } },
    exit: { opacity: 0, y: 4, transition: { duration: enabled ? DURATION.short : 0, ease: EASING.exit } },
  }),
  commandPalette: (enabled: boolean): Variants => ({
    hidden: { opacity: 0, scale: 0.98, y: -6 },
    visible: { opacity: 1, scale: 1, y: 0, transition: { duration: enabled ? DURATION.standard : 0, ease: EASING.enter } },
    exit: { opacity: 0, scale: 0.98, y: -4, transition: { duration: enabled ? DURATION.short : 0, ease: EASING.exit } },
  }),
  contextualPanel: (enabled: boolean): Variants => ({
    hidden: { opacity: 0, x: 12 },
    visible: { opacity: 1, x: 0, transition: { duration: enabled ? DURATION.long : 0, ease: EASING.emphasized } },
    exit: { opacity: 0, x: 8, transition: { duration: enabled ? DURATION.standard : 0, ease: EASING.exit } },
  }),

  /* Navigation */
  route: (enabled: boolean): Variants => ({
    hidden: { opacity: 0, y: 10 },
    visible: { opacity: 1, y: 0, transition: { duration: enabled ? DURATION.standard : 0, ease: EASING.enter } },
    exit: { opacity: 0, y: -6, transition: { duration: enabled ? DURATION.short : 0, ease: EASING.exit } },
  }),
  workspaceShift: (enabled: boolean): Transition => ({
    duration: enabled ? DURATION.long : 0,
    ease: EASING.emphasized,
  }),

  /* Data */
  counter: (enabled: boolean): Transition => ({
    duration: enabled ? DURATION.long : 0,
    ease: EASING.data,
  }),
  graphUpdate: (enabled: boolean): Transition => ({
    duration: enabled ? DURATION.immersive : 0,
    ease: EASING.data,
  }),
  progress: (enabled: boolean): Transition => ({
    duration: enabled ? DURATION.short : 0,
    ease: EASING.standard,
  }),
  liveEvent: (enabled: boolean): Variants => ({
    hidden: { opacity: 0, y: 4 },
    visible: { opacity: 1, y: 0, transition: { duration: enabled ? DURATION.short : 0, ease: EASING.enter } },
    exit: { opacity: 0, transition: { duration: enabled ? DURATION.instant : 0, ease: EASING.exit } },
  }),
  listItemArrival: (enabled: boolean): Variants => ({
    hidden: { opacity: 0, y: 6 },
    visible: (i: number = 0) => ({
      opacity: 1, y: 0,
      transition: { duration: enabled ? DURATION.short : 0, ease: EASING.enter, delay: enabled ? Math.min(i * 0.04, 0.3) : 0 },
    }),
    exit: { opacity: 0, transition: { duration: enabled ? DURATION.instant : 0 } },
  }),

  /* Agent */
  agentActivation: (enabled: boolean): Variants => ({
    idle: { opacity: 0.75, scale: 1 },
    active: { opacity: 1, scale: 1.04, transition: { duration: enabled ? DURATION.long : 0, ease: EASING.emphasized, repeat: Infinity, repeatType: "reverse", repeatDelay: 0.4 } },
  }),
  stageAdvance: (enabled: boolean): Transition => ({
    duration: enabled ? DURATION.standard : 0,
    ease: EASING.emphasized,
  }),
  toolExecution: (enabled: boolean): Transition => ({
    duration: enabled ? DURATION.short : 0,
    ease: EASING.standard,
  }),
  approvalGate: (enabled: boolean): Variants => ({
    waiting: { opacity: 1, x: 0 },
    granted: { opacity: 1, x: 0, transition: { duration: enabled ? DURATION.long : 0, ease: EASING.emphasized } },
  }),
  agentComplete: (enabled: boolean): Variants => ({
    running: { opacity: 0.9, scale: 0.99 },
    complete: { opacity: 1, scale: 1, transition: { duration: enabled ? DURATION.standard : 0, ease: EASING.emphasized } },
  }),
  agentFailure: (enabled: boolean): Variants => ({
    running: { opacity: 1 },
    failed: { opacity: [1, 0.72, 1], transition: { duration: enabled ? DURATION.short : 0, ease: EASING.exit } },
  }),

  /* 3D (duration/ease consumed by the Living Relay; durations in seconds) */
  globeRotation: (enabled: boolean): { duration: number; ease: Bezier } => ({
    duration: enabled ? DURATION.immersive : 0,
    ease: EASING.camera,
  }),
  nodeFocus: (enabled: boolean): { duration: number; ease: Bezier } => ({
    duration: enabled ? DURATION.long : 0,
    ease: EASING.emphasized,
  }),
  cameraMove: (enabled: boolean): { duration: number; ease: Bezier } => ({
    duration: enabled ? DURATION.immersive : 0,
    ease: EASING.camera,
  }),
  networkExpand: (enabled: boolean): { duration: number; ease: Bezier } => ({
    duration: enabled ? DURATION.immersive : 0,
    ease: EASING.data,
  }),
  topographicShift: (enabled: boolean): { duration: number; ease: Bezier } => ({
    duration: enabled ? DURATION.immersive : 0,
    ease: EASING.standard,
  }),
} as const;

/** Central constants consumed by the Living Relay 3D engine. */
export const RELAY_MOTION = {
  rotationRadPerSec: 0.05,
  globeRotation: patterns.globeRotation(true),
  nodeFocus: patterns.nodeFocus(true),
  cameraMove: patterns.cameraMove(true),
  networkExpand: patterns.networkExpand(true),
  topographicShift: patterns.topographicShift(true),
} as const;

/** Stagger container for lists/timelines. */
export const stagger = (enabled: boolean, per = 0.04, cap = 0.3): Variants => ({
  hidden: {},
  visible: { transition: { staggerChildren: enabled ? Math.min(per, cap) : 0, delayChildren: 0 } },
});

/* --------------------------------- hook ------------------------------------ */

export function useMotion() {
  const { motionEnabled } = useTavyraPrefs();
  return useMemo(
    () => ({
      enabled: motionEnabled,
      DURATION,
      EASING,
      patterns,
      /** Convenience: transition for enter transitions. */
      enter: { duration: motionEnabled ? DURATION.standard : 0, ease: EASING.enter } as Transition,
      exitT: { duration: motionEnabled ? DURATION.short : 0, ease: EASING.exit } as Transition,
    }),
    [motionEnabled]
  );
}
