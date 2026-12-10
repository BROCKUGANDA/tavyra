"use client";
/**
 * TAVYRA platform shell.
 *
 * Route registry with permissions · role-aware navigation · RBAC route guards ·
 * session-aware topbar (identity chip) · workspace switcher · ⌘K palette ·
 * theme/motion/haptic preferences · hash-based internal routing (single-route
 * deployment contract).
 *
 * Access model: the landing page and the accessibility statement are public.
 * Every other route declares the permission it requires; the guard resolves
 * each navigation to "open", "authenticate" or "explain-and-redirect". The
 * design-system authoring surfaces live under #/admin/* and require the
 * commandant's ds.author grant — they are never advertised to other roles.
 *
 * NOTE: the motion preference is destructured as `motionPref` — never `motion` —
 * so the framer-motion `motion` binding can never be shadowed.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import dynamic from "next/dynamic";
import {
  CommandSidebar, CommandPalette, Topbar, useCommandPalette, EmblemMark, Wordmark,
  type NavSection, type CommandDef,
} from "@/ds/navigation";
import { TvBadge, TvButton, TvIconButton, TvSwitch, cx } from "@/ds/primitives";
import { TvPopover, TvDrawer, useToast } from "@/ds/overlays";
import { useTavyraPrefs, THEME_LABELS } from "@/ds/theme";
import { RouteSkeleton } from "@/ds/loading";
import { ErrorState } from "@/ds/errors";
import { LockedSurface, DemoCountdown } from "@/ds/gating";
import { TavyraIcon } from "@tavyra/icons";
import { RelayGlyph } from "@tavyra/glyphs";
import { DEMO_DATA_LABEL } from "@/lib/demo-data";
import { markStep } from "@/lib/tour-progress";
import { useSession, ROLE_META, ROLE_PERMISSIONS, PERMISSION_LABELS, type TavyraPermission } from "@/lib/rbac";
import { LandingView } from "./landing";
const OverviewView = dynamic(() => import("./views/foundation-views").then((m) => ({ default: m.OverviewView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const FoundationsView = dynamic(() => import("./views/foundation-views").then((m) => ({ default: m.FoundationsView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const ThemesView = dynamic(() => import("./views/foundation-views").then((m) => ({ default: m.ThemesView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const ColorsView = dynamic(() => import("./views/foundation-views").then((m) => ({ default: m.ColorsView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const TypographyView = dynamic(() => import("./views/foundation-views").then((m) => ({ default: m.TypographyView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const IconsView = dynamic(() => import("./views/library-views").then((m) => ({ default: m.IconsView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const GlyphsView = dynamic(() => import("./views/library-views").then((m) => ({ default: m.GlyphsView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const MotionView = dynamic(() => import("./views/library-views").then((m) => ({ default: m.MotionView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const ComponentsView = dynamic(() => import("./views/component-views").then((m) => ({ default: m.ComponentsView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const PatternsView = dynamic(() => import("./views/component-views").then((m) => ({ default: m.PatternsView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const AccessibilityView = dynamic(() => import("./views/component-views").then((m) => ({ default: m.AccessibilityView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const AssetRegistryView = dynamic(() => import("./views/component-views").then((m) => ({ default: m.AssetRegistryView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const AuthView = dynamic(() => import("./views/auth-view").then((m) => ({ default: m.AuthView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const RoleDashboard = dynamic(() => import("./views/dashboards").then((m) => ({ default: m.RoleDashboard })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const AccountView = dynamic(() => import("./views/dashboards").then((m) => ({ default: m.AccountView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const IntakeView = dynamic(() => import("./views/intake").then((m) => ({ default: m.IntakeView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const CasesView = dynamic(() => import("./views/cases").then((m) => ({ default: m.CasesView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const ProofView = dynamic(() => import("./views/proof").then((m) => ({ default: m.ProofView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const FleetView = dynamic(() => import("./views/fleet").then((m) => ({ default: m.FleetView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const AnalyticsView = dynamic(() => import("./views/analytics").then((m) => ({ default: m.AnalyticsView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const IntegrationsView = dynamic(() => import("./views/integrations").then((m) => ({ default: m.IntegrationsView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const ChainView = dynamic(() => import("./views/chain").then((m) => ({ default: m.ChainView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const TransparencyView = dynamic(() => import("./views/transparency").then((m) => ({ default: m.TransparencyView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const GovernanceView = dynamic(() => import("./views/governance").then((m) => ({ default: m.GovernanceView })), { loading: () => <RouteSkeleton variant="dashboard" /> });
const AccessControlView = dynamic(() => import("./views/access-control").then((m) => ({ default: m.AccessControlView })), { loading: () => <RouteSkeleton variant="dashboard" /> });

// Client-only islands — heavy modules stay out of the initial bundle and the server render.
const Relay3DView = dynamic(
  () => import("./views/relay-view").then((m) => ({ default: m.Relay3DView })),
  { ssr: false, loading: () => <RouteSkeleton variant="dashboard" /> }
);
const OperationsView = dynamic(
  () => import("./views/operations").then((m) => ({ default: m.OperationsView })),
  { ssr: false, loading: () => <RouteSkeleton variant="dashboard" /> }
);

/* ------------------------------ route registry ------------------------------ */
/**
 * Single source of truth for routes + access. `permission: undefined` marks a
 * public route; a signed-in user always holds `platform.command`, which gates
 * the dashboard and account surfaces.
 */
interface RouteDef {
  id: string;
  label: string;
  crumbs: readonly string[];
  permission?: TavyraPermission;
  /** Public routes render outside the authenticated app chrome. */
  public?: boolean;
  /** Design-system authoring surfaces (admin-only). */
  admin?: boolean;
  /** Self-serve registration variant of the auth surface. */
  signup?: boolean;
}

const ROUTES: RouteDef[] = [
  { id: "landing", label: "TAVYRA home", crumbs: ["TAVYRA", "Platform"], public: true },
  { id: "auth", label: "Sign in", crumbs: ["TAVYRA", "Sign in"], public: true },
  { id: "signup", label: "Create account", crumbs: ["TAVYRA", "Create account"], public: true, signup: true },
  { id: "dashboard", label: "Command overview", crumbs: ["TAVYRA", "Command"], permission: "platform.command" },
  { id: "account", label: "Account & preferences", crumbs: ["TAVYRA", "Account"], permission: "platform.command" },
  { id: "intake", label: "Signal intake", crumbs: ["TAVYRA", "Signals", "Intake"], permission: "intake.submit" },
  { id: "cases", label: "Case directory", crumbs: ["TAVYRA", "Signals", "Case directory"], permission: "cases.view" },
  { id: "operations", label: "Operations workspace", crumbs: ["TAVYRA", "Operations", "Workspace"], permission: "ops.view" },
  { id: "fleet", label: "Agent fleet", crumbs: ["TAVYRA", "Operations", "Agent fleet"], permission: "ops.view" },
  { id: "proof", label: "Proof ledger & integrations", crumbs: ["TAVYRA", "Operations", "Proof ledger"], permission: "ops.view" },
  { id: "governance", label: "Jurisdictional governance", crumbs: ["TAVYRA", "Operations", "Governance"], permission: "ops.view" },
  { id: "integrations", label: "Integration Fabric", crumbs: ["TAVYRA", "Operations", "Integrations"], permission: "integrations.view" },
  { id: "chain", label: "Chain operations", crumbs: ["TAVYRA", "Operations", "Chain"], permission: "chain.view" },
  { id: "relay3d", label: "Living Relay 3D", crumbs: ["TAVYRA", "Intelligence", "Relay engine"], permission: "relay.view" },
  { id: "transparency", label: "Public transparency", crumbs: ["TAVYRA", "Public", "Transparency"], permission: "transparency.view" },
  { id: "accessibility", label: "Accessibility statement", crumbs: ["TAVYRA", "Public", "Accessibility"], public: true },

  // Administration — commandant only, namespaced under admin/.
  { id: "admin/access", label: "Access control", crumbs: ["Administration", "Identity", "Access control"], permission: "ds.author", admin: true },
  { id: "admin/overview", label: "DS · Overview", crumbs: ["Administration", "Design system", "Overview"], permission: "ds.author", admin: true },
  { id: "admin/foundations", label: "DS · Foundations", crumbs: ["Administration", "Design system", "Foundations"], permission: "ds.author", admin: true },
  { id: "admin/themes", label: "DS · Themes", crumbs: ["Administration", "Design system", "Themes"], permission: "ds.author", admin: true },
  { id: "admin/colors", label: "DS · Colors", crumbs: ["Administration", "Design system", "Colors"], permission: "ds.author", admin: true },
  { id: "admin/typography", label: "DS · Typography", crumbs: ["Administration", "Design system", "Typography"], permission: "ds.author", admin: true },
  { id: "admin/icons", label: "DS · Icons", crumbs: ["Administration", "Design system", "Icon library"], permission: "ds.author", admin: true },
  { id: "admin/glyphs", label: "DS · Glyphs", crumbs: ["Administration", "Design system", "Relay glyphs"], permission: "ds.author", admin: true },
  { id: "admin/motion", label: "DS · Motion", crumbs: ["Administration", "Design system", "Motion engine"], permission: "ds.author", admin: true },
  { id: "admin/components", label: "DS · Components", crumbs: ["Administration", "Design system", "Components"], permission: "ds.author", admin: true },
  { id: "admin/patterns", label: "DS · Patterns", crumbs: ["Administration", "Design system", "Patterns"], permission: "ds.author", admin: true },
  { id: "admin/assets", label: "Asset registry", crumbs: ["Administration", "Governance", "Asset registry"], permission: "ds.author", admin: true },
];

type RouteId = string;

/* ------------------------------ nav composition ------------------------------ */

function buildNavSections(role: keyof typeof ROLE_META, can: (p: TavyraPermission) => boolean): NavSection[] {
  const sections: NavSection[] = [
    {
      id: "workspace", label: "Workspace",
      items: [
        { id: "dashboard", label: ROLE_META[role].homeLabel, icon: "agent-core" },
        { id: "account", label: "Account & preferences", icon: "sec-shield" },
        { id: "accessibility", label: "Accessibility", icon: "a11y-focus" },
      ],
    },
  ];
  if (can("intake.submit") || can("cases.view")) {
    sections.push({
      id: "signals", label: "Signals",
      items: [
        ...(can("intake.submit") ? [{ id: "intake", label: "Signal intake", icon: "evidence-scan" }] : []),
        ...(can("cases.view") ? [{ id: "cases", label: "Case directory", icon: "ops-clipboard" }] : []),
      ],
    });
  }
  if (can("ops.view")) {
    sections.push({
      id: "operations", label: "Operations",
      items: [
        { id: "operations", label: "Operations workspace", icon: "ops-clipboard" },
        { id: "fleet", label: "Agent fleet", icon: "agent-core" },
        { id: "proof", label: "Proof ledger", icon: "chain-merkle" },
        { id: "governance", label: "Governance", icon: "juris-scale" },
        ...(can("integrations.view") ? [{ id: "integrations", label: "Integration Fabric", icon: "ops-clipboard" }] : []),
        ...(can("chain.view") ? [{ id: "chain", label: "Chain operations", icon: "chain-merkle" }] : []),
      ],
    });
  }
  if (can("analytics.view") || can("relay.view")) {
    sections.push({
      id: "intelligence", label: "Intelligence",
      items: [
        ...(can("analytics.view") ? [{ id: "analytics", label: "Analytics", icon: "ana-trend" }] : []),
        ...(can("relay.view") ? [{ id: "relay3d", label: "Living Relay 3D", icon: "geo-globe" }] : []),
      ],
    });
  }
  if (can("transparency.view")) {
    sections.push({
      id: "public", label: "Public",
      items: [
        { id: "transparency", label: "Public transparency", icon: "sec-shield-check" },
      ],
    });
  }
  if (can("ds.author")) {
    sections.push({
      id: "admin", label: "Administration",
      items: [
        { id: "admin/access", label: "Access control", icon: "gov-hierarchy", badge: "admin" },
        { id: "admin/overview", label: "DS Overview", icon: "agent-core" },
        { id: "admin/foundations", label: "Foundations", icon: "nav-grid" },
        { id: "admin/themes", label: "Themes", icon: "a11y-contrast" },
        { id: "admin/colors", label: "Colors", icon: "ana-donut" },
        { id: "admin/typography", label: "Typography", icon: "comm-message" },
        { id: "admin/icons", label: "Icons", icon: "nav-crosshair" },
        { id: "admin/glyphs", label: "Glyphs", icon: "nav-pin" },
        { id: "admin/motion", label: "Motion", icon: "a11y-motion" },
        { id: "admin/components", label: "Components", icon: "ops-task-checks" },
        { id: "admin/patterns", label: "Patterns", icon: "note-alert" },
        { id: "admin/assets", label: "Asset registry", icon: "evidence-seal" },
      ],
    });
  }
  return sections;
}

/* ================================== SHELL ================================== */

export function Portal() {
  const { user, session, ready, can, signOut } = useSession();
  const [hash, setHash] = useState<RouteId>("landing");
  const [collapsed, setCollapsed] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { theme, setTheme, motion: motionPref, setMotion, haptics, setHaptics } = useTavyraPrefs();
  const { push } = useToast();
  const routeMounted = useRef(false);

  /* Signed-in institutional users never sit on the auth views — resolved by
     derivation, not by a setState-in-effect redirect. Explorer (tour)
     sessions are the exception: creating a free account is the intended
     upgrade path and signUp() replaces the tour session in one step. */
  const activeId = session && session.tier !== "tour" && (hash === "auth" || hash === "signup") ? "dashboard" : hash;

  const view = ROUTES.find((r) => r.id === activeId);
  const routeAnnouncement = `${view?.label ?? "TAVYRA home"} opened`;

  /* Hash routing (single visible route deployment contract).
     Empty hash = the flagship landing page. Hashes that match an existing
     element id (e.g. the skip link's #tvy-main) are in-page anchors and must
     never switch the active view. Unknown hashes fall back to landing. */
  useEffect(() => {
    const apply = () => {
      const raw = window.location.hash.replace(/^#\/?/, "");
      if (raw && document.getElementById(raw)) return;
      const h = raw || "landing";
      if (!ROUTES.some((r) => r.id === h)) {
        window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#/landing`);
      }
      setHash(ROUTES.some((r) => r.id === h) ? h : "landing");
    };
    apply();
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
  }, []);

  const navigate = useCallback((id: string) => {
    const target = ROUTES.some((r) => r.id === id) ? id : "landing";
    window.location.hash = `/${target}`;
    setHash(target);
  }, []);

  const endSession = useCallback(() => {
    void signOut()
      .then(() => push({ title: "Session ended", body: "You are signed out. Local preferences remain on this device.", tone: "info" }))
      .catch(() => push({ title: "Sign-out incomplete", body: "The local session ended, but the server could not confirm it. Close this browser to clear the cookie.", tone: "danger" }))
      .finally(() => navigate("landing"));
  }, [signOut, push, navigate]);

  useCommandPalette(paletteOpen, setPaletteOpen);

  useEffect(() => {
    if (!ready) return;
    const label = view?.label ?? "TAVYRA home";
    document.title = activeId === "landing" ? "TAVYRA — The Living Relay" : `${label} · TAVYRA`;
    if (!routeMounted.current) {
      routeMounted.current = true;
      return;
    }
    const frame = window.requestAnimationFrame(() => {
      const main = document.getElementById("tvy-main");
      main?.scrollTo({ top: 0 });
      main?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeId, ready, view]);

  /* ------------------------------ access gate ------------------------------ */
  /** Resolves the current hash into open / authenticate / denied. */
  const gate = useMemo(() => {
    if (!view) return { kind: "ok" as const };
    if (!view.permission) return { kind: "ok" as const };
    if (!ready) return { kind: "pending" as const };
    if (!user) return { kind: "auth" as const, reason: `Sign in to open “${view.label}”.` };
    if (!can(view.permission)) return { kind: "denied" as const, permission: view.permission };
    return { kind: "ok" as const };
  }, [view, ready, user, can]);

  /* ------------------------ guided checklist tracking ------------------------ */
  /**
   * The tour-progress checklist ticks steps off as they genuinely happen —
   * tour surfaces visited, members-only surfaces previewed through the
   * explained gate, account personalization. The signup step self-completes
   * the moment the session tier upgrades. Progress persists per account on
   * this device, so resuming the tour keeps every earned check.
   */
  useEffect(() => {
    if (!user || !session) return;
    if (session.tier === "tour") {
      markStep(user.id, "start");
      if (activeId === "relay3d") markStep(user.id, "relay");
      if (activeId === "transparency") markStep(user.id, "transparency");
      if (view?.permission && !can(view.permission)) markStep(user.id, "preview-gate");
    } else if (activeId === "account") {
      markStep(user.id, "profile");
    }
  }, [user, session, activeId, view, can]);

  const navSections = useMemo(
    () => (user ? buildNavSections(user.role, can) : []),
    [user, can]
  );

  /* --------------------------- workspace switcher --------------------------- */
  const workspaces = useMemo(() => {
    if (!user) return [{ id: "public", label: "Public experience", route: "landing" }];
    const list: Array<{ id: string; label: string; route: string }> = [
      { id: "command", label: ROLE_META[user.role].homeLabel, route: "dashboard" },
    ];
    if (can("ops.view")) list.push({ id: "operations", label: "Operations", route: "operations" });
    if (can("ds.author")) list.push({ id: "design", label: "Administration", route: "admin/access" });
    list.push({ id: "public", label: "Public experience", route: "landing" });
    return list;
  }, [user, can]);

  const activeWorkspaceId = useMemo(() => {
    if (activeId.startsWith("admin/")) return "design";
    if (activeId === "operations" || activeId === "relay3d" || activeId === "integrations" || activeId === "chain") return "operations";
    if (activeId === "landing" || activeId === "accessibility") return "public";
    return "command";
  }, [activeId]);

  /* ------------------------------ command palette ------------------------------ */
  const commands = useMemo<CommandDef[]>(() => {
    const navCommands: CommandDef[] = ROUTES.filter((r) => {
      if (r.id === "auth") return false;
      if (r.public) return true; // landing + accessibility are open to everyone
      return user && r.permission ? can(r.permission) : false;
    }).map((r) => ({
      id: `view-${r.id}`,
      label: `Go to ${r.label}`,
      hint: r.admin ? "admin" : r.public ? "public" : "workspace",
      group: "Navigate",
      icon: r.admin ? "sec-lock" : "nav-route",
      run: () => navigate(r.id),
    }));

    const sessionCommands: CommandDef[] = user
      ? [
          { id: "account", label: "Open account & preferences", hint: "session", group: "Session", icon: "sec-shield", run: () => navigate("account") },
          { id: "signout", label: "Sign out", hint: session ? `expires ${new Date(session.expiresAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : undefined, group: "Session", icon: "nav-route", run: endSession },
        ]
      : [
          { id: "tour", label: "Start the one-click demo tour", hint: "20 min · read-only", group: "Session", icon: "a11y-focus", run: () => navigate("auth") },
          { id: "signup", label: "Create free account", hint: "contributor", group: "Session", icon: "sec-shield", run: () => navigate("signup") },
          { id: "signin", label: "Sign in with a demo identity", hint: "session", group: "Session", icon: "sec-shield", run: () => navigate("auth") },
        ];

    const prefCommands: CommandDef[] = [
      ...(["abyss", "porcelain", "obsidian"] as const).map((t) => ({
        id: `theme-${t}`, label: `Switch theme: ${THEME_LABELS[t].name}`, hint: THEME_LABELS[t].appearance, group: "Preferences",
        icon: "a11y-contrast", run: () => { setTheme(t); push({ title: `Theme: ${THEME_LABELS[t].name}`, body: THEME_LABELS[t].description, tone: "info" }); },
      })),
      { id: "motion-toggle", label: motionPref === "on" ? "Reduce interface motion" : "Enable interface motion", hint: "preference", group: "Preferences", icon: "a11y-motion", run: () => { setMotion(motionPref === "on" ? "off" : "on"); } },
      { id: "haptics-toggle", label: haptics === "on" ? "Disable haptic feedback" : "Enable haptic feedback (supported devices)", hint: "preference", group: "Preferences", icon: "agent-waveform", run: () => { setHaptics(haptics === "on" ? "off" : "on"); } },
    ];

    return [...navCommands, ...sessionCommands, ...prefCommands];
  }, [user, session, can, navigate, endSession, setTheme, setMotion, setHaptics, motionPref, haptics, push]);

  /* ------------------------------ prefs popover ------------------------------ */
  const prefsPanel = (
    <TvPopover
      trigger={<TvIconButton icon="a11y-contrast" label="Theme and preferences" className="border border-line text-ink-2 hover:text-ink" size={32} />}
      width={280}
    >
      <div className="flex flex-col gap-3.5">
        <p className="tvy-label text-ink-2">Operating environment</p>
        {(["abyss", "porcelain", "obsidian"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTheme(t)}
            aria-pressed={theme === t}
            className={cx(
              "flex w-full items-center justify-between rounded-[var(--tvy-radius-md)] px-3 py-2 text-left text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--tvy-color-focus-ring)]",
              theme === t ? "bg-accent-subtle text-ink" : "text-ink-2 hover:bg-[var(--tvy-color-action-ghost)]"
            )}
          >
            <span><span className="font-semibold">{THEME_LABELS[t].name}</span></span>
            {theme === t && <TavyraIcon name="sys-dot-ok" size={14} label="active" />}
          </button>
        ))}
        <div className="flex items-center justify-between">
          <p className="text-[13px] font-medium text-ink">Interface motion</p>
          <TvSwitch checked={motionPref === "on"} onCheckedChange={(v) => setMotion(v ? "on" : "off")} label="Interface motion" />
        </div>
        <div className="flex items-center justify-between">
          <p className="text-[13px] font-medium text-ink">Haptic feedback</p>
          <TvSwitch checked={haptics === "on"} onCheckedChange={(v) => setHaptics(v ? "on" : "off")} label="Haptic feedback" />
        </div>
      </div>
    </TvPopover>
  );

  /* ------------------------------ identity chip ------------------------------ */
  const identityChip = user ? (
    <TvPopover
      width={280}
      trigger={
        <button
          className="tvy-focus-ring flex h-9 items-center gap-2.5 rounded-[var(--tvy-radius-md)] border border-line px-2.5 transition-colors hover:border-line-strong"
          aria-label={`Signed in as ${user.name} — open session menu`}
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full border border-line text-accent-text">
            <RelayGlyph glyph={user.glyph} size={14} />
          </span>
          <span className="hidden text-[12.5px] font-medium text-ink sm:inline">{user.name.split(" ")[0]}</span>
          <TvBadge tone={user.role === "admin" ? "accent" : "neutral"} className="hidden md:inline-flex">{ROLE_META[user.role].name.toLowerCase()}</TvBadge>
        </button>
      }
    >
      <div className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-1">
          <p className="text-[13.5px] font-semibold text-ink">{user.name}</p>
          <p className="tvy-body-s text-ink-3">{user.title} · {user.org}</p>
          <p className="tvy-micro text-ink-3">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ROLE_PERMISSIONS[user.role].slice(0, 4).map((p) => (
            <TvBadge key={p} tone="info">{PERMISSION_LABELS[p]}</TvBadge>
          ))}
          {ROLE_PERMISSIONS[user.role].length > 4 && <TvBadge tone="neutral">+{ROLE_PERMISSIONS[user.role].length - 4}</TvBadge>}
        </div>
        <div className="flex flex-col gap-1.5">
          <TvButton variant="secondary" size="sm" icon="sec-shield" onClick={() => navigate("account")}>Account & preferences</TvButton>
          <TvButton variant="ghost" size="sm" icon="nav-route" onClick={endSession}>Sign out</TvButton>
        </div>
      </div>
    </TvPopover>
  ) : (
    <TvButton variant="primary" size="sm" icon="sec-shield" onClick={() => navigate("auth")}>Sign in</TvButton>
  );

  /* -------------------------------- view body -------------------------------- */
  const content = (
    <>
      {activeId === "dashboard" && user && <RoleDashboard role={user.role} onNavigate={navigate} />}
      {activeId === "account" && <AccountView onNavigate={navigate} />}
      {activeId === "intake" && <IntakeView />}
      {activeId === "cases" && <CasesView />}
      {activeId === "operations" && <OperationsView />}
      {activeId === "integrations" && <IntegrationsView />}
      {activeId === "chain" && <ChainView />}
      {activeId === "fleet" && <FleetView />}
      {activeId === "proof" && <ProofView />}
      {activeId === "governance" && <GovernanceView />}
      {activeId === "analytics" && <AnalyticsView />}
      {activeId === "relay3d" && <Relay3DView />}
      {activeId === "transparency" && <TransparencyView onNavigate={navigate} />}
      {activeId === "accessibility" && <AccessibilityView />}
      {activeId === "admin/access" && <AccessControlView />}
      {activeId === "admin/overview" && <OverviewView onNavigate={(id) => navigate(remap(id))} />}
      {activeId === "admin/foundations" && <FoundationsView />}
      {activeId === "admin/themes" && <ThemesView />}
      {activeId === "admin/colors" && <ColorsView />}
      {activeId === "admin/typography" && <TypographyView />}
      {activeId === "admin/icons" && <IconsView />}
      {activeId === "admin/glyphs" && <GlyphsView />}
      {activeId === "admin/motion" && <MotionView />}
      {activeId === "admin/components" && <ComponentsView />}
      {activeId === "admin/patterns" && <PatternsView />}
      {activeId === "admin/assets" && <AssetRegistryView />}
    </>
  );

  /* --------------------------- chrome: auth / landing --------------------------- */

  if (!ready) {
    return (
      <div className="flex h-dvh items-center justify-center bg-canvas">
        <RouteSkeleton variant="dashboard" />
      </div>
    );
  }

  if (activeId === "auth" || activeId === "signup" || gate.kind === "auth") {
    return (
      <div className="flex h-dvh overflow-hidden bg-canvas">
        <a href="#tvy-main" className="tvy-skip-link">Skip to main content</a>
        <p className="sr-only" aria-live="polite">{routeAnnouncement}</p>
        <main id="tvy-main" className="tvy-scrollbox relative flex-1" tabIndex={-1} aria-label={activeId === "signup" ? "Create a TAVYRA account" : "Sign in to TAVYRA"}>
          <div className="mx-auto flex w-full max-w-[1240px] flex-col">
            <PublicTopBar onHome={() => navigate("landing")} user={user} onNavigate={navigate} />
            <AuthView
              key={activeId}
              reason={gate.kind === "auth" ? gate.reason : undefined}
              returnTo={view && !view.public && view.id !== "auth" && view.id !== "signup" ? view.id : undefined}
              initialMode={activeId === "signup" ? "signup" : "signin"}
              onNavigate={navigate}
            />
          </div>
        </main>
        <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} commands={commands} />
      </div>
    );
  }

  if (activeId === "landing") {
    return (
      <div className="flex h-dvh overflow-hidden bg-canvas">
        <a href="#tvy-main" className="tvy-skip-link">Skip to main content</a>
        <p className="sr-only" aria-live="polite">{routeAnnouncement}</p>
        <main id="tvy-main" className="tvy-scrollbox relative flex-1" tabIndex={-1} aria-label="TAVYRA platform">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key="landing" exit={motionPref === "on" ? { opacity: 0 } : undefined}>
              <LandingView onNavigate={navigate} onOpenPalette={() => setPaletteOpen(true)} user={user} />
            </motion.div>
          </AnimatePresence>
        </main>
        <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} commands={commands} />
      </div>
    );
  }

  /* --------------------- chrome: public page (signed out) --------------------- */
  if (view?.public && !user) {
    return (
      <div className="flex h-dvh overflow-hidden bg-canvas">
        <a href="#tvy-main" className="tvy-skip-link">Skip to main content</a>
        <p className="sr-only" aria-live="polite">{routeAnnouncement}</p>
        <main id="tvy-main" className="tvy-scrollbox relative flex-1" tabIndex={-1} aria-label={view.label}>
          <div className="mx-auto flex w-full max-w-[1240px] flex-col">
            <PublicTopBar onHome={() => navigate("landing")} user={user} onNavigate={navigate} />
            <div className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 md:px-8">
              <AnimatePresence mode="wait">
                <motion.div key={activeId} initial={motionPref === "on" ? { opacity: 0, y: 10 } : false} animate={{ opacity: 1, y: 0 }} exit={motionPref === "on" ? { opacity: 0, y: -6 } : undefined}
                  transition={{ duration: motionPref === "on" ? 0.24 : 0, ease: [0, 0, 0.2, 1] }}>
                  {content}
                </motion.div>
              </AnimatePresence>
            </div>
            <AppFooter />
          </div>
        </main>
        <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} commands={commands} />
      </div>
    );
  }

  /* ----------------------------- chrome: app shell ----------------------------- */

  const denied = gate.kind === "denied";

  return (
    <div className="flex h-dvh overflow-hidden bg-canvas">
      <a href="#tvy-main" className="tvy-skip-link">Skip to main content</a>
      <p className="sr-only" aria-live="polite">{routeAnnouncement}</p>

      {/* Sidebar */}
      {user && (
        <aside className="hidden h-full md:block">
          <CommandSidebar
            sections={navSections}
            active={activeId}
            onNavigate={navigate}
            collapsed={collapsed}
            onToggle={() => setCollapsed(!collapsed)}
            footer={
              <div className="flex items-center gap-2 px-1">
                <EmblemMark size={20} />
                {!collapsed && (
                  <div className="min-w-0">
                    <p className="tvy-micro text-ink-3">THE LIVING RELAY</p>
                    <p className="tvy-mono-s truncate text-[10px] text-ink-3">v1.0 · build 2026.11.25</p>
                  </div>
                )}
              </div>
            }
          />
        </aside>
      )}

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          breadcrumbs={view?.crumbs ?? ["TAVYRA"]}
          workspace={activeWorkspaceId}
          workspaces={workspaces}
          onWorkspace={(id) => {
            const target = workspaces.find((w) => w.id === id);
            if (target) navigate(target.route);
          }}
          onOpenPalette={() => setPaletteOpen(true)}
          actions={
            <>
              {prefsPanel}
              {session?.tier === "tour" && <span className="hidden sm:inline-flex"><DemoCountdown expiresAt={session.expiresAt} label="tour ends" /></span>}
              {identityChip}
              {activeId === "operations" && <span className="hidden lg:inline-flex"><TvBadge tone="info">live cases + concept demo</TvBadge></span>}
            </>
          }
        />

        {/* View region */}
        <main id="tvy-main" className="tvy-scrollbox relative flex-1" tabIndex={-1} aria-label={view?.label ?? "TAVYRA"}>
          <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-8 px-4 py-8 md:px-8">
            <AnimatePresence mode="wait">
              <motion.div key={activeId} initial={motionPref === "on" ? { opacity: 0, y: 10 } : false} animate={{ opacity: 1, y: 0 }} exit={motionPref === "on" ? { opacity: 0, y: -6 } : undefined}
                transition={{ duration: motionPref === "on" ? 0.24 : 0, ease: [0, 0, 0.2, 1] }}>
                {gate.kind === "denied" && user ? (
                  <LockedSurface
                    permission={gate.permission}
                    surface={view?.label}
                    onNavigateHome={() => navigate("dashboard")}
                    onSignup={() => navigate("signup")}
                    onSignin={() => navigate("auth")}
                  />
                ) : denied ? (
                  <div className="mx-auto max-w-[640px] pt-6">
                    <ErrorState
                      code="PERMISSION_DENIED"
                      diagnosticRef={`route:${activeId}`}
                      onRetry={() => navigate("dashboard")}
                      onSecondary={() => navigate("account")}
                      secondaryLabel="Review your permissions"
                    />
                  </div>
                ) : content}
              </motion.div>
            </AnimatePresence>

            <AppFooter />
          </div>
        </main>
      </div>

      {/* Mobile navigation */}
      {user && <MobileNav sections={navSections} active={activeId} onNavigate={navigate} />}

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} commands={commands} />
    </div>
  );
}

/* --------------------------- shared chrome pieces --------------------------- */

function PublicTopBar({ onHome, user, onNavigate }: { onHome: () => void; user: ReturnType<typeof useSession>["user"]; onNavigate: (id: string) => void }) {
  return (
    <header className="tvy-mat-glass sticky top-0 z-40 border-x-0 border-t-0">
      <div className="mx-auto flex h-16 w-full max-w-[1240px] items-center gap-4 px-4 md:px-8">
        <button onClick={onHome} className="tvy-focus-ring flex items-center gap-3 rounded-[var(--tvy-radius-md)]" aria-label="TAVYRA — back to home">
          <EmblemMark size={30} />
          <Wordmark className="text-[16px]" />
        </button>
        <span aria-hidden className="h-5 w-px bg-[var(--tvy-color-border-divider)]" />
        <p className="tvy-micro hidden text-ink-3 sm:block">CIVIC INTELLIGENCE INFRASTRUCTURE</p>
        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <TvButton variant="secondary" size="sm" icon="agent-core" onClick={() => onNavigate("dashboard")}><span className="hidden sm:inline">Your workspace</span><span className="sm:hidden">Workspace</span></TvButton>
          ) : (
            <>
              <TvButton variant="accentOutline" size="sm" icon="a11y-focus" onClick={() => onNavigate("auth")} className="max-sm:!hidden whitespace-nowrap">Try the demo</TvButton>
              <TvButton variant="primary" size="sm" icon="sec-shield" onClick={() => onNavigate("signup")}><span className="hidden sm:inline">Sign up free</span><span className="sm:hidden">Sign up</span></TvButton>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function AppFooter() {
  return (
    <footer className="mt-8 border-t border-line-subtle pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <EmblemMark size={22} />
          <div>
            <Wordmark className="text-[13px]" />
            <p className="tvy-micro text-ink-3">The Living Relay · original design system · AI Azimara</p>
          </div>
        </div>
        <p className="tvy-mono-s text-[11px] text-ink-3">Tokens: DTCG source → generated CSS/TS · Contrast audit: WCAG 2.2 AA pass</p>
      </div>
    </footer>
  );
}

function MobileNav({ sections, active, onNavigate }: { sections: NavSection[]; active: string; onNavigate: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-[60] md:hidden">
        <TvIconButton
          icon="nav-grid"
          label="Open navigation"
          size={48}
          className="tvy-shadow-floating border border-line bg-elevated text-ink"
          onClick={() => setOpen(true)}
        />
      </div>
      <TvDrawer open={open} onOpenChange={setOpen} title="Navigation">
        <CommandSidebar
          sections={sections}
          active={active}
          onNavigate={(id) => { onNavigate(id); setOpen(false); }}
          collapsed={false}
          onToggle={() => setOpen(false)}
        />
      </TvDrawer>
    </>
  );
}

/* ---------------------------- legacy-id remap ---------------------------- */
/**
 * Design-system views were authored against unprefixed view ids; admin routes
 * are namespaced. This remap keeps the underlying view modules untouched.
 */
function remap(id: string): string {
  if (id === "assets") return "admin/assets";
  if (id === "access") return "admin/access";
  if (["overview", "foundations", "themes", "colors", "typography", "icons", "glyphs", "motion", "components", "patterns"].includes(id)) {
    return `admin/${id}`;
  }
  return id;
}
