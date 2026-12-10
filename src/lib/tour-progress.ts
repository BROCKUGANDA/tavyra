"use client";
/**
 * TAVYRA — tour-progress guided checklist store.
 *
 * The funnel is honest and self-serve: an Explorer sees exactly which tour
 * steps are left, every completed step is checked off as it happens, and the
 * moment the tour's three free surfaces are exhausted the checklist converges
 * on the one action that unlocks the rest — creating a free Contributor
 * account. Contributors get their own onboarding checklist the same way.
 *
 * Progress persists per account on this device (localStorage, keyed by
 * account id) through an external store, so components read it with
 * useSyncExternalStore — hydration-safe, no setState-in-effect cascades.
 */

import { useSyncExternalStore } from "react";

/* -------------------------------- step catalog ------------------------------- */

export interface TourStep {
  id: string;
  label: string;
  body: string;
  icon: string;
  /** Route the step's action opens (empty for auto-completed steps). */
  route?: string;
  action: string;
}

/** Explorer tour — the one-click demo funnel. */
export const TOUR_STEPS: TourStep[] = [
  {
    id: "start",
    label: "Begin the guided tour",
    body: "One click, no signup — a 20-minute read-only Explorer session on real platform surfaces.",
    icon: "a11y-focus",
    action: "Started automatically",
  },
  {
    id: "relay",
    label: "Watch the Living Relay",
    body: "Open the signature 3D engine and see signals, evidence and proof move across the mineral globe.",
    icon: "geo-globe",
    route: "relay3d",
    action: "Open the Living Relay",
  },
  {
    id: "transparency",
    label: "Read the public ledger",
    body: "The transparency surface publishes verified resolutions — the same records institutions sign.",
    icon: "sec-shield-check",
    route: "transparency",
    action: "Open the ledger",
  },
  {
    id: "preview-gate",
    label: "Preview what signup unlocks",
    body: "Open any members-only surface to see the explained gate — nothing is revealed half-way.",
    icon: "sec-lock",
    action: "Visit any gated surface",
  },
  {
    id: "signup",
    label: "Create your free account",
    body: "A free Contributor account keeps the tour's reach plus signal intake, the case directory and a persistent account.",
    icon: "sec-shield",
    route: "signup",
    action: "Create free account",
  },
];

/** Contributor onboarding — after signup, the same pattern drives activation. */
export const MEMBER_STEPS: TourStep[] = [
  {
    id: "profile",
    label: "Personalize your account",
    body: "Set how you appear on records and tune theme, motion and haptic preferences.",
    icon: "sec-shield",
    route: "account",
    action: "Open account settings",
  },
  {
    id: "intake",
    label: "Submit your first signal",
    body: "File a report through the governed intake console — SERA normalizes it and it becomes a persistent case.",
    icon: "evidence-scan",
    route: "intake",
    action: "Open signal intake",
  },
  {
    id: "case-filed",
    label: "See your case in the registry",
    body: "Your submission becomes a case with a permanent reference — follow it end to end in the directory.",
    icon: "ops-clipboard",
    route: "cases",
    action: "Open the case directory",
  },
  {
    id: "relay",
    label: "Explore the Living Relay",
    body: "See your signal in context — the relay renders the loaded dataset as a living mineral globe.",
    icon: "geo-globe",
    route: "relay3d",
    action: "Open the Living Relay",
  },
  {
    id: "transparency",
    label: "Follow the public ledger",
    body: "Verified resolutions are published publicly — track how outcomes are proven, not just claimed.",
    icon: "sec-shield-check",
    route: "transparency",
    action: "Open the ledger",
  },
];

/* ---------------------------------- store ----------------------------------- */

const STORAGE_KEY = "tvy.tour-progress.v1";

interface ProgressMap {
  /** accountId → completed step ids */
  [accountId: string]: string[];
}

let cached: ProgressMap | null = null;
let cacheRead = false;
const listeners = new Set<() => void>();

function readMap(): ProgressMap {
  if (!cacheRead) {
    cached = (() => {
      if (typeof window === "undefined") return {};
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw) as unknown;
        if (!parsed || typeof parsed !== "object") return {};
        const out: ProgressMap = {};
        for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
          if (Array.isArray(v)) out[k] = v.filter((s): s is string => typeof s === "string");
        }
        return out;
      } catch {
        return {};
      }
    })();
    cacheRead = true;
  }
  return cached ?? {};
}

function writeMap(next: ProgressMap) {
  cached = next;
  cacheRead = true;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable — progress lives for the tab only */
  }
  listeners.forEach((l) => l());
}

/** Marks a step complete for an account. Idempotent; no-op when signed out. */
export function markStep(accountId: string | undefined | null, stepId: string) {
  if (!accountId) return;
  const map = readMap();
  const done = map[accountId] ?? [];
  if (done.includes(stepId)) return;
  writeMap({ ...map, [accountId]: [...done, stepId] });
}

/** True when the account has completed the step (sync read for one-off checks). */
export function hasStep(accountId: string | undefined | null, stepId: string): boolean {
  if (!accountId) return false;
  return (readMap()[accountId] ?? []).includes(stepId);
}

export function resetProgress(accountId: string) {
  const map = readMap();
  if (!map[accountId]) return;
  const next = { ...map };
  delete next[accountId];
  writeMap(next);
}

const store = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot: readMap,
  getServerSnapshot: () => ({}) as ProgressMap,
};

/* ----------------------------------- hook ----------------------------------- */

export interface ChecklistState {
  steps: Array<TourStep & { done: boolean }>;
  doneCount: number;
  total: number;
  percent: number;
  complete: boolean;
}

/**
 * Live checklist for the account's tier. Ticks `signup` automatically once the
 * session tier upgrades past the tour, and `case-filed` is driven by intake
 * submissions through markStep().
 */
export function useChecklist(accountId: string | undefined | null, tier: "tour" | "member" | "institutional" | undefined): ChecklistState {
  const map = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  const catalog = tier === "tour" ? TOUR_STEPS : MEMBER_STEPS;
  const done = accountId ? map[accountId] ?? [] : [];

  const steps = catalog.map((s) => ({
    ...s,
    // The upgrade step self-completes the moment the account leaves the tour tier.
    done: done.includes(s.id) || (!!tier && tier !== "tour" && s.id === "signup"),
  }));
  const doneCount = steps.filter((s) => s.done).length;

  return {
    steps,
    doneCount,
    total: steps.length,
    percent: steps.length ? Math.round((doneCount / steps.length) * 100) : 0,
    complete: steps.length > 0 && doneCount === steps.length,
  };
}
