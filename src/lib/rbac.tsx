"use client";
/**
 * TAVYRA — Role-based access control (RBAC), tiers and session layer.
 *
 * Client session context for the platform shell. The shared account catalog
 * declares roles once; navigation, route guards and API authorization all
 * derive from the same permission set. Identity is issued by the server and
 * carried in an HttpOnly cookie — localStorage is never an authorization
 * boundary.
 *
 * TIER MODEL
 *  - "tour"          — 20-minute, read-only Explorer session.
 *  - "member"        — device-bound Contributor account with a server-side
 *                      record and a secret used only to resume this device.
 *  - "institutional" — clearly-labelled synthetic operator, analyst, observer
 *                      and commandant identities for evaluation.
 */
import {
  createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode,
} from "react";
import {
  DEMO_ACCOUNTS, TOUR_ACCOUNT, ROLE_META, ROLE_PERMISSIONS, PERMISSION_LABELS, TIER_LABELS, ROLE_ORDER,
  findDemoAccount, can as roleCan,
  type TavyraAccount, type TavyraRole, type TavyraTier, type TavyraPermission,
} from "./account-catalog";

export {
  DEMO_ACCOUNTS, TOUR_ACCOUNT, ROLE_META, ROLE_PERMISSIONS, PERMISSION_LABELS, TIER_LABELS, ROLE_ORDER,
} from "./account-catalog";
export type { TavyraAccount, TavyraRole, TavyraTier, TavyraPermission } from "./account-catalog";

/* --------------------------- registered account store --------------------------- */

interface RegisteredAccount {
  account: TavyraAccount;
}

interface LegacyRegisteredAccount {
  account: TavyraAccount;
  deviceSecret: string;
}

const REGISTERED_KEY = "tvy.accounts.v3";
const LEGACY_REGISTERED_KEY = "tvy.accounts.v2";
const ACCOUNT_FIELDS: Array<keyof TavyraAccount> = ["id", "name", "role", "title", "org", "email", "glyph", "focus", "emailVerified"];
let memoryRegistered: RegisteredAccount[] = [];

function cleanAccount(account: TavyraAccount): TavyraAccount {
  const clean = {} as TavyraAccount;
  for (const field of ACCOUNT_FIELDS) clean[field] = account[field] as never;
  clean.registered = true;
  return clean;
}

function loadRegistered(): RegisteredAccount[] {
  if (typeof window === "undefined") return memoryRegistered;
  try {
    const raw = window.localStorage.getItem(REGISTERED_KEY);
    if (!raw) return memoryRegistered;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return memoryRegistered;
    return parsed
      .filter((record): record is RegisteredAccount => {
        if (!record || typeof record !== "object") return false;
        const candidate = record as Partial<RegisteredAccount>;
        return !!candidate.account &&
          typeof candidate.account.id === "string" &&
          candidate.account.role === "member";
      })
      .map(({ account }) => ({ account: cleanAccount(account) }));
  } catch {
    return memoryRegistered;
  }
}

function loadLegacyRegistered(): LegacyRegisteredAccount[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LEGACY_REGISTERED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((record): record is LegacyRegisteredAccount => {
        if (!record || typeof record !== "object") return false;
        const candidate = record as Partial<LegacyRegisteredAccount>;
        return !!candidate.account &&
          typeof candidate.account.id === "string" &&
          candidate.account.role === "member" &&
          typeof candidate.deviceSecret === "string" &&
          /^[a-f0-9]{64}$/.test(candidate.deviceSecret);
      })
      .map(({ account, deviceSecret }) => ({ account: cleanAccount(account), deviceSecret }));
  } catch {
    return [];
  }
}

function removeLegacyAccount(accountId: string) {
  if (typeof window === "undefined") return;
  try {
    const remaining = loadLegacyRegistered().filter((record) => record.account.id !== accountId);
    if (remaining.length) window.localStorage.setItem(LEGACY_REGISTERED_KEY, JSON.stringify(remaining));
    else window.localStorage.removeItem(LEGACY_REGISTERED_KEY);
  } catch {
    /* Storage unavailable — the server-issued HttpOnly cookie remains authoritative. */
  }
}

function saveRegistered(accounts: RegisteredAccount[]) {
  memoryRegistered = accounts;
  try {
    window.localStorage.setItem(REGISTERED_KEY, JSON.stringify(accounts));
  } catch {
    /* Storage unavailable — the account remains resumable in this tab. */
  }
}

/** All resolvable identities: demo directory first, then current and legacy device accounts. */
export function listAccounts(): TavyraAccount[] {
  const current = loadRegistered().map((record) => record.account);
  const legacy = loadLegacyRegistered()
    .map((record) => record.account)
    .filter((account) => !current.some((candidate) => candidate.id === account.id));
  return [...DEMO_ACCOUNTS, ...current, ...legacy];
}

/* --------------------------------- session ---------------------------------- */

export interface TavyraSession {
  accountId: string;
  role: TavyraRole;
  tier: TavyraTier;
  issuedAt: number;
  expiresAt: number;
  provider: string;
}

interface SessionState {
  session: TavyraSession;
  user: TavyraAccount;
}

interface SessionResponse {
  session: TavyraSession | null;
  user: TavyraAccount | null;
  error?: string;
}

const signedOut: SessionState | null = null;
let cachedSession: SessionState | null = signedOut;
const sessionListeners = new Set<() => void>();
let sessionChannel: BroadcastChannel | null = null;

function commitSession(next: SessionState | null, broadcast = false) {
  cachedSession = next;
  sessionListeners.forEach((listener) => listener());
  if (broadcast) sessionChannel?.postMessage({ type: "session-changed" });
}

const sessionStore = {
  subscribe(listener: () => void) {
    sessionListeners.add(listener);
    return () => sessionListeners.delete(listener);
  },
  getSnapshot: () => cachedSession,
  getServerSnapshot: () => signedOut,
};

async function sessionRequest(path: string, body?: unknown): Promise<SessionResponse> {
  const response = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "same-origin",
    cache: "no-store",
  });
  const payload = await response.json().catch(() => null) as SessionResponse | null;
  if (!response.ok || !payload) {
    throw new Error(payload?.error ?? "The account service is unavailable — try again shortly.");
  }
  return payload;
}

/* --------------------------------- context ---------------------------------- */

export interface SignUpProfile {
  name: string;
  email: string;
  org?: string;
}

export interface SignUpResult {
  session: TavyraSession;
  account: TavyraAccount;
}

interface SessionContextValue {
  session: TavyraSession | null;
  user: TavyraAccount | null;
  ready: boolean;
  can: (permission: TavyraPermission) => boolean;
  startTour: () => Promise<TavyraSession>;
  signUp: (profile: SignUpProfile) => Promise<SignUpResult>;
  signIn: (accountId: string, accessCode?: string) => Promise<TavyraSession>;
  signOut: () => Promise<void>;
  requestEmailLink: (action: "verify" | "recover", email: string) => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(sessionStore.subscribe, sessionStore.getSnapshot, sessionStore.getServerSnapshot);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    if (typeof BroadcastChannel !== "undefined") {
      sessionChannel = new BroadcastChannel("tvy-session");
      sessionChannel.onmessage = () => {
        void sessionRequest("/api/session")
          .then((payload) => {
            if (!active) return;
            commitSession(payload.session && payload.user ? { session: payload.session, user: payload.user } : null);
          })
          .catch(() => undefined);
      };
    }
    void sessionRequest("/api/session")
      .then((payload) => {
        if (!active) return;
        commitSession(payload.session && payload.user ? { session: payload.session, user: payload.user } : null);
      })
      .catch(() => {
        if (active) commitSession(null);
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
      sessionChannel?.close();
      sessionChannel = null;
    };
  }, []);

  useEffect(() => {
    if (!state) return;
    const remaining = state.session.expiresAt - Date.now();
    if (remaining <= 0) {
      commitSession(null);
      return;
    }
    const timer = window.setTimeout(() => commitSession(null), remaining);
    return () => window.clearTimeout(timer);
  }, [state]);

  const acceptSession = useCallback((payload: SessionResponse): SessionState => {
    if (!payload.session || !payload.user) throw new Error("The account service returned an invalid session.");
    const next = { session: payload.session, user: payload.user };
    if (next.user.registered) {
      const accounts = loadRegistered().filter((record) => record.account.id !== next.user.id);
      accounts.push({ account: next.user });
      saveRegistered(accounts);
    }
    commitSession(next, true);
    return next;
  }, []);

  const startTour = useCallback(async (): Promise<TavyraSession> => {
    const payload = await sessionRequest("/api/session", { action: "tour" });
    return acceptSession(payload).session;
  }, [acceptSession]);

  const signUp = useCallback(async (profile: SignUpProfile): Promise<SignUpResult> => {
    const name = profile.name.trim();
    const email = profile.email.trim().toLowerCase();
    const org = profile.org?.trim() ?? "";
    if (name.length < 2 || name.length > 80) throw new Error("Enter a display name between 2 and 80 characters.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) throw new Error("Enter a valid email address.");
    if (org.length > 120) throw new Error("Keep the organization name under 120 characters.");

    const payload = await sessionRequest("/api/session", { action: "signup", name, email, org });
    const next = acceptSession(payload);
    return { session: next.session, account: next.user };
  }, [acceptSession]);

  const signIn = useCallback(async (accountId: string, accessCode?: string): Promise<TavyraSession> => {
    const demo = findDemoAccount(accountId);
    if (demo && demo.id !== TOUR_ACCOUNT.id) {
      return acceptSession(await sessionRequest("/api/session", { action: "demo", accountId, ...(accessCode ? { accessCode } : {}) })).session;
    }
    const registered = loadRegistered().find((record) => record.account.id === accountId);
    if (registered) {
      return acceptSession(await sessionRequest("/api/session", { action: "resume", accountId })).session;
    }
    const legacy = loadLegacyRegistered().find((record) => record.account.id === accountId);
    if (!legacy) throw new Error("This device account is no longer available — create a new account or contact support for recovery.");
    const next = acceptSession(await sessionRequest("/api/session", {
      action: "migrate",
      accountId,
      legacyDeviceSecret: legacy.deviceSecret,
    }));
    saveRegistered([...loadRegistered(), { account: next.user }]);
    removeLegacyAccount(accountId);
    return next.session;
  }, [acceptSession]);

  const signOut = useCallback(async (): Promise<void> => {
    try {
      await sessionRequest("/api/session", { action: "signout" });
    } finally {
      commitSession(null, true);
    }
  }, []);
  const requestEmailLink = useCallback(async (action: "verify" | "recover", email: string) => {
    await sessionRequest("/api/auth/email/request", { action, email });
  }, []);
  const can = useCallback(
    (permission: TavyraPermission) => (state && state.session.expiresAt > Date.now() ? roleCan(state.session.role, permission) : false),
    [state]
  );

  const value = useMemo<SessionContextValue>(() => ({
    session: state?.session ?? null,
    user: state?.user ?? null,
    ready,
    can,
    startTour,
    signUp,
    signIn,
    signOut,
    requestEmailLink,
  }), [state, ready, can, startTour, signUp, signIn, signOut, requestEmailLink]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside <SessionProvider>");
  return ctx;
}
