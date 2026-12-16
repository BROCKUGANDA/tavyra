"use client";
/**
 * TAVYRA haptic feedback system.
 * Progressive enhancement over the Vibration API. Haptics are NEVER
 * required to understand a status — they are a tactile confirmation layer
 * with a global user preference and silent fallback everywhere.
 *
 * Capability is probed honestly and memoized at module level; React reads it
 * through useSyncExternalStore so the server snapshot (unsupported) and the
 * client snapshot never cause a cascading render.
 */
import { useContext, useSyncExternalStore } from "react";
import { PrefCtx } from "../theme";

export type HapticPattern =
  | "lightInteraction"
  | "selection"
  | "success"
  | "warning"
  | "error"
  | "criticalConfirmation";

/** Vibration durations/pauses in ms. Tuned to be perceptible but short. */
export const HAPTIC_PATTERNS: Record<HapticPattern, number | number[]> = {
  lightInteraction: 8,
  selection: 14,
  success: [18, 40, 18],
  warning: [26, 60, 26],
  error: [30, 50, 30, 50, 30],
  criticalConfirmation: [40, 60, 40, 60, 70],
};

let cachedSupport: boolean | null = null;
function probeSupport(): boolean {
  if (cachedSupport === null) {
    cachedSupport = typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
  }
  return cachedSupport;
}
const capabilityStore = {
  subscribe: () => () => undefined, // capability never changes within a document lifetime
  getSnapshot: probeSupport,
  getServerSnapshot: () => false,
};

export interface HapticStatus {
  supported: boolean;
  enabled: boolean;
}

/** Probe capability honestly; call patterns through `haptic()`. */
export function useHaptics(): HapticStatus & { haptic: (p: HapticPattern) => void } {
  const supported = useSyncExternalStore(capabilityStore.subscribe, capabilityStore.getSnapshot, capabilityStore.getServerSnapshot);
  const prefCtx = useContext(PrefCtx);
  const enabled = prefCtx?.haptics === "on" && supported;

  const haptic = (pattern: HapticPattern) => {
    if (!enabled) return;
    try {
      (navigator as Navigator & { vibrate?: (p: number | number[]) => boolean }).vibrate?.(
        HAPTIC_PATTERNS[pattern]
      );
    } catch {
      /* silence — haptics are optional by contract */
    }
  };

  return { supported, enabled, haptic };
}
