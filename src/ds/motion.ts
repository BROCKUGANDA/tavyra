"use client";
/**
 * TAVYRA motion engine.
 * Centralized duration + easing tokens, an effective-motion hook and
 * sanctioned animation pattern presets. Every pattern has a purpose;
 * none of them are decorative loops. Respect prefers-reduced-motion and
 * the user-controlled motion setting (see ThemeProvider).
 */
import { useMemo } from "react";
import { useTavyraPrefs } from "./theme";
import type { Transition, Variants } from "framer-motion";

/* ------------------------------- raw tokens -------------------------------- */

export const DURATION = {
  instant: 0.08,
  micro: 0.12,
  short: 0.18,
  standard: 0.24,
  long: 0.36,
  immersive: 0.56,
} as const;

export const EASING = {
  standard: [0.2, 0, 0, 1] as const,
  enter: [0, 0, 0.2, 1] as const,
  exit: [0.4, 0, 1, 1] as const,
  emphasized: [0.2, 0.8, 0.2, 1] as const,
  settle: [0.34, 1.3, 0.64, 1] as const,
  data: [0.3, 0, 0.2, 1] as const,
  camera: [0.45, 0, 0.15, 1] as const,
};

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
  approvalGate: (enabled: boolean): Variants => ({
    waiting: { opacity: 1, x: 0 },
    granted: { opacity: 1, x: 0, transition: { duration: enabled ? DURATION.long : 0, ease: EASING.emphasized } },
  }),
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
