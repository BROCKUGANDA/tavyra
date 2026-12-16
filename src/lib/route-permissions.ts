import type { TavyraPermission } from "./account-catalog";

/**
 * TAVYRA route registry + App Router map (Phase 4).
 *
 * This is the single source of truth for navigation and access. Every
 * legacy hash id maps to a real App Router path; server layouts enforce
 * `permission` (client guards are UX only); `hrefFor` is the ONLY place
 * path strings live.
 *
 * Legacy id → path families:
 *  - public:     landing `/`, auth `/auth`, signup `/signup`, accessibility `/accessibility`
 *  - workspace:  dashboard `/app`, account `/app/account`
 *  - signals:    intake `/app/intake`, cases `/app/cases`
 *  - operations: operations `/app/operations`, fleet `/app/agents`, proof `/app/proof`,
 *                governance `/app/governance`, integrations `/app/integrations`, chain `/app/chain`
 *  - intelligence: analytics `/app/analytics`, relay3d `/app/relay3d`
 *  - public:     transparency `/app/transparency`
 *  - administration (ds.author): admin/* `/design-system/*`, admin/access `/design-system/access`
 */

export interface RouteDef {
  id: string;
  label: string;
  crumbs: readonly string[];
  /** Real App Router path. */
  href: string;
  permission?: TavyraPermission;
  /** Public routes render outside the authenticated app chrome. */
  public?: boolean;
  /** Design-system authoring surfaces (commandant only). */
  admin?: boolean;
  /** Self-serve registration variant of the auth surface. */
  signup?: boolean;
}

export const ROUTES: RouteDef[] = [
  { id: "landing", label: "TAVYRA home", href: "/", crumbs: ["TAVYRA", "Platform"], public: true },
  { id: "auth", label: "Sign in", href: "/auth", crumbs: ["TAVYRA", "Sign in"], public: true },
  { id: "signup", label: "Create account", href: "/signup", crumbs: ["TAVYRA", "Create account"], public: true, signup: true },
  { id: "dashboard", label: "Command overview", href: "/app/overview", crumbs: ["TAVYRA", "Command"], permission: "platform.command" },
  { id: "account", label: "Account & preferences", href: "/app/account", crumbs: ["TAVYRA", "Account"], permission: "platform.command" },
  { id: "intake", label: "Signal intake", href: "/app/intake", crumbs: ["TAVYRA", "Signals", "Intake"], permission: "intake.submit" },
  { id: "cases", label: "Case directory", href: "/app/cases", crumbs: ["TAVYRA", "Signals", "Case directory"], permission: "cases.view" },
  { id: "operations", label: "Operations workspace", href: "/app/operations", crumbs: ["TAVYRA", "Operations", "Workspace"], permission: "ops.view" },
  { id: "workflow", label: "Relay Workspace", href: "/app/workflow", crumbs: ["TAVYRA", "Operations", "Relay Workspace"], permission: "ops.view" },
  { id: "fleet", label: "Agent fleet", href: "/app/agents", crumbs: ["TAVYRA", "Operations", "Agent fleet"], permission: "ops.view" },
  { id: "proof", label: "Proof ledger & integrations", href: "/app/proof", crumbs: ["TAVYRA", "Operations", "Proof ledger"], permission: "ops.view" },
  { id: "governance", label: "Jurisdictional governance", href: "/app/governance", crumbs: ["TAVYRA", "Operations", "Governance"], permission: "ops.view" },
  { id: "integrations", label: "Integration Fabric", href: "/app/integrations", crumbs: ["TAVYRA", "Operations", "Integrations"], permission: "integrations.view" },
  { id: "chain", label: "Chain operations", href: "/app/chain", crumbs: ["TAVYRA", "Operations", "Chain"], permission: "chain.view" },
  { id: "relay3d", label: "Living Relay 3D", href: "/app/relay3d", crumbs: ["TAVYRA", "Intelligence", "Relay engine"], permission: "relay.view" },
  { id: "transparency", label: "Public transparency", href: "/app/transparency", crumbs: ["TAVYRA", "Public", "Transparency"], permission: "transparency.view" },
  { id: "accessibility", label: "Accessibility statement", href: "/accessibility", crumbs: ["TAVYRA", "Public", "Accessibility"], public: true },
  { id: "status", label: "System status", href: "/status", crumbs: ["TAVYRA", "Public", "Status"], public: true },
  { id: "privacy", label: "Privacy & retention", href: "/privacy", crumbs: ["TAVYRA", "Public", "Privacy"], public: true },
  { id: "judge", label: "Judge briefing", href: "/judge", crumbs: ["TAVYRA", "Public", "Judge briefing"], public: true },

  // Administration — commandant only. Spec §19 names these /design-system/*.
  { id: "admin/access", label: "Access control", href: "/design-system/access", crumbs: ["Administration", "Identity", "Access control"], permission: "ds.author", admin: true },
  { id: "admin/overview", label: "DS · Overview", href: "/design-system", crumbs: ["Administration", "Design system", "Overview"], permission: "ds.author", admin: true },
  { id: "admin/foundations", label: "DS · Foundations", href: "/design-system/foundations", crumbs: ["Administration", "Design system", "Foundations"], permission: "ds.author", admin: true },
  { id: "admin/themes", label: "DS · Themes", href: "/design-system/themes", crumbs: ["Administration", "Design system", "Themes"], permission: "ds.author", admin: true },
  { id: "admin/colors", label: "DS · Colors", href: "/design-system/colors", crumbs: ["Administration", "Design system", "Colors"], permission: "ds.author", admin: true },
  { id: "admin/typography", label: "DS · Typography", href: "/design-system/typography", crumbs: ["Administration", "Design system", "Typography"], permission: "ds.author", admin: true },
  { id: "admin/icons", label: "DS · Icons", href: "/design-system/icons", crumbs: ["Administration", "Design system", "Icon library"], permission: "ds.author", admin: true },
  { id: "admin/glyphs", label: "DS · Glyphs", href: "/design-system/glyphs", crumbs: ["Administration", "Design system", "Relay glyphs"], permission: "ds.author", admin: true },
  { id: "admin/motion", label: "DS · Motion", href: "/design-system/motion", crumbs: ["Administration", "Design system", "Motion engine"], permission: "ds.author", admin: true },
  { id: "admin/3d", label: "DS · 3D Living Relay", href: "/design-system/3d", crumbs: ["Administration", "Design system", "3D Living Relay"], permission: "ds.author", admin: true },
  { id: "admin/components", label: "DS · Components", href: "/design-system/components", crumbs: ["Administration", "Design system", "Components"], permission: "ds.author", admin: true },
  { id: "admin/patterns", label: "DS · Patterns", href: "/design-system/patterns", crumbs: ["Administration", "Design system", "Patterns"], permission: "ds.author", admin: true },
  { id: "admin/accessibility", label: "DS · Accessibility", href: "/design-system/accessibility", crumbs: ["Administration", "Design system", "Accessibility"], permission: "ds.author", admin: true },
  { id: "admin/assets", label: "Asset registry", href: "/design-system/asset-registry", crumbs: ["Administration", "Governance", "Asset registry"], permission: "ds.author", admin: true },
];

const BY_ID = new Map(ROUTES.map((r) => [r.id, r]));
const BY_HREF = new Map(ROUTES.map((r) => [r.href, r]));

/** Real path for a legacy route id; unknown ids fall back to the landing page. */
export function hrefFor(id: string): string {
  return BY_ID.get(id)?.href ?? "/";
}

/** Route definition for a legacy id, if it exists. */
export function routeById(id: string): RouteDef | undefined {
  return BY_ID.get(id);
}

/** Route definition for a real pathname (exact match; query/hash ignored). */
export function routeByHref(pathname: string): RouteDef | undefined {
  const path = pathname.split(/[?#]/)[0] ?? pathname;
  return BY_HREF.get(path);
}

/** Legacy unprefixed DS view ids (authored before the admin/ namespace). */
export function remapLegacyId(id: string): string {
  if (id === "assets") return "admin/assets";
  if (id === "access") return "admin/access";
  if (id === "3d") return "admin/3d";
  if (["overview", "foundations", "themes", "colors", "typography", "icons", "glyphs", "motion", "components", "patterns"].includes(id)) {
    return `admin/${id}`;
  }
  return id;
}
