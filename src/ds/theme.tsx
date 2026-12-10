"use client";
/**
 * TAVYRA theme + preference runtime.
 * The document attributes (written pre-hydration by the first-paint script),
 * localStorage and the OS reduced-motion media query are external systems;
 * React synchronizes through useSyncExternalStore — no cascading renders,
 * hydration-safe, first-paint correct.
 */
import {
  createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore,
  type ReactNode,
} from "react";
import { THEME_NAMES, type TavyraThemeName } from "@tavyra/generated/tokens";

export type MotionPreference = "on" | "off";
export type HapticPreference = "on" | "off";

const THEME_KEY = "tvy-theme";
const MOTION_KEY = "tvy-motion";
const HAPTICS_KEY = "tvy-haptics";

/* ------------------------------ external stores ----------------------------- */

function readLS(key: string, allowed: readonly string[], fallback: string): string {
  try {
    const v = localStorage.getItem(key);
    return v && allowed.includes(v) ? v : fallback;
  } catch {
    return fallback;
  }
}

function writeLS(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* private mode */ }
}

/** Snapshot of a document attribute, observed via MutationObserver. */
function attrStore(attr: string, fallback: string) {
  let cached: string | null = null;
  return {
    subscribe(onChange: () => void) {
      const obs = new MutationObserver(() => {
        cached = null;
        onChange();
      });
      obs.observe(document.documentElement, { attributes: true, attributeFilter: [attr] });
      return () => obs.disconnect();
    },
    getSnapshot() {
      if (cached === null) cached = document.documentElement.getAttribute(attr) ?? fallback;
      return cached;
    },
    getServerSnapshot() {
      return fallback;
    },
  };
}

const themeStore = attrStore("data-theme", "abyss");
const motionStore = attrStore("data-motion", "on");
const hapticsStore = attrStore("data-haptics", "off");

/** OS reduced-motion preference as an external store. */
const reducedMotionStore = {
  subscribe(onChange: () => void) {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  },
  getSnapshot() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  },
  getServerSnapshot() {
    return false;
  },
};

/* --------------------------------- context --------------------------------- */

interface Preferences {
  theme: TavyraThemeName;
  motion: MotionPreference;
  haptics: HapticPreference;
  systemReducedMotion: boolean;
  setTheme: (t: TavyraThemeName) => void;
  setMotion: (m: MotionPreference) => void;
  setHaptics: (h: HapticPreference) => void;
  /** Effective motion state: user setting wins over OS preference. */
  motionEnabled: boolean;
}

export const PrefCtx = createContext<Preferences | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const rawTheme = useSyncExternalStore(themeStore.subscribe, themeStore.getSnapshot, themeStore.getServerSnapshot);
  const rawMotion = useSyncExternalStore(motionStore.subscribe, motionStore.getSnapshot, motionStore.getServerSnapshot);
  const rawHaptics = useSyncExternalStore(hapticsStore.subscribe, hapticsStore.getSnapshot, hapticsStore.getServerSnapshot);
  const systemReducedMotion = useSyncExternalStore(
    reducedMotionStore.subscribe,
    reducedMotionStore.getSnapshot,
    reducedMotionStore.getServerSnapshot
  );

  const theme: TavyraThemeName = THEME_NAMES.includes(rawTheme as TavyraThemeName) ? (rawTheme as TavyraThemeName) : "abyss";
  const motion: MotionPreference = rawMotion === "off" ? "off" : "on";
  const haptics: HapticPreference = rawHaptics === "on" ? "on" : "off";

  useEffect(() => {
    const color = theme === "porcelain" ? "#F4F2EB" : theme === "obsidian" ? "#030A0E" : "#07151C";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", color);
  }, [theme]);

  const setTheme = useCallback((t: TavyraThemeName) => {
    document.documentElement.setAttribute("data-theme", t);
    writeLS(THEME_KEY, t);
  }, []);

  const setMotion = useCallback((m: MotionPreference) => {
    document.documentElement.setAttribute("data-motion", m);
    writeLS(MOTION_KEY, m);
  }, []);

  const setHaptics = useCallback((h: HapticPreference) => {
    if (h === "on") document.documentElement.setAttribute("data-haptics", "on");
    else document.documentElement.removeAttribute("data-haptics");
    writeLS(HAPTICS_KEY, h);
  }, []);

  const value = useMemo<Preferences>(() => ({
    theme, motion, haptics, systemReducedMotion,
    setTheme, setMotion, setHaptics,
    motionEnabled: motion === "on" && !systemReducedMotion,
  }), [theme, motion, haptics, systemReducedMotion, setTheme, setMotion, setHaptics]);

  return <PrefCtx.Provider value={value}>{children}</PrefCtx.Provider>;
}

export function useTavyraPrefs(): Preferences {
  const ctx = useContext(PrefCtx);
  if (!ctx) throw new Error("useTavyraPrefs must be used inside <ThemeProvider>");
  return ctx;
}

export const THEME_LABELS: Record<TavyraThemeName, { name: string; description: string; appearance: "dark" | "light" }> = {
  abyss: { name: "ABYSS", description: "Primary dark operating environment", appearance: "dark" },
  porcelain: { name: "PORCELAIN", description: "Warm light executive environment", appearance: "light" },
  obsidian: { name: "OBSIDIAN", description: "High-contrast command environment", appearance: "dark" },
};
