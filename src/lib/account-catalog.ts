export type TavyraRole = "admin" | "operator" | "analyst" | "member" | "viewer" | "demo";
export type TavyraTier = "tour" | "member" | "institutional";

export interface RoleMeta {
  id: TavyraRole;
  name: string;
  title: string;
  summary: string;
  glyph: string;
  homeLabel: string;
  tier: TavyraTier;
}

export const ROLE_META: Record<TavyraRole, RoleMeta> = {
  admin: {
    id: "admin", name: "Commandant", title: "Platform commandant", glyph: "juris", tier: "institutional",
    summary: "Full platform authority — operations, governance, analytics and design-system administration.",
    homeLabel: "Command overview",
  },
  operator: {
    id: "operator", name: "Operator", title: "Relay operator", glyph: "steward", tier: "institutional",
    summary: "Runs the relay day to day — case triage, approvals, fleet supervision and connector health.",
    homeLabel: "Operations overview",
  },
  analyst: {
    id: "analyst", name: "Analyst", title: "Impact analyst", glyph: "vectra", tier: "institutional",
    summary: "Reads the relay — trends, verification quality, proof integrity and outcome analytics.",
    homeLabel: "Analytics overview",
  },
  member: {
    id: "member", name: "Contributor", title: "Community contributor", glyph: "relay", tier: "member",
    summary: "Registered free account — submit signals, follow cases end to end, explore the Living Relay.",
    homeLabel: "Contributor overview",
  },
  viewer: {
    id: "viewer", name: "Observer", title: "Public observer", glyph: "relay-core", tier: "institutional",
    summary: "Public transparency access — verified resolutions and platform status only.",
    homeLabel: "Transparency overview",
  },
  demo: {
    id: "demo", name: "Explorer", title: "Live-demo explorer", glyph: "relay-core", tier: "tour",
    summary: "One-click guided tour — 20 minutes, read-only. Create a free account to keep exploring.",
    homeLabel: "Demo tour",
  },
};

export const ROLE_ORDER: readonly TavyraRole[] = ["admin", "operator", "analyst", "member", "viewer", "demo"];

export const TIER_LABELS: Record<TavyraTier, string> = {
  tour: "Explorer tour",
  member: "Contributor (free)",
  institutional: "Institutional",
};

export type TavyraPermission =
  | "platform.command"
  | "intake.submit"
  | "cases.view"
  | "ops.view"
  | "ops.approve"
  | "relay.view"
  | "analytics.view"
  | "transparency.view"
  | "ds.author"
  | "integrations.view"
  | "integrations.manage"
  | "chain.view"
  | "chain.manage";

export const PERMISSION_LABELS: Record<TavyraPermission, string> = {
  "platform.command": "Command overview",
  "intake.submit": "Signal intake",
  "cases.view": "Case directory",
  "ops.view": "Operations workspace",
  "ops.approve": "Consequential approvals",
  "relay.view": "Living Relay engine",
  "analytics.view": "Analytics surfaces",
  "transparency.view": "Public transparency",
  "ds.author": "Design-system administration",
  "integrations.view": "Integration command center",
  "integrations.manage": "Integration management",
  "chain.view": "Chain operations center",
  "chain.manage": "Chain administration",
};

export const ROLE_PERMISSIONS: Record<TavyraRole, readonly TavyraPermission[]> = {
  admin: ["platform.command", "intake.submit", "cases.view", "ops.view", "ops.approve", "relay.view", "analytics.view", "transparency.view", "ds.author", "integrations.view", "integrations.manage", "chain.view", "chain.manage"],
  operator: ["platform.command", "intake.submit", "cases.view", "ops.view", "ops.approve", "relay.view", "transparency.view", "integrations.view", "integrations.manage", "chain.view"],
  analyst: ["platform.command", "cases.view", "ops.view", "relay.view", "analytics.view", "transparency.view", "integrations.view", "chain.view"],
  member: ["platform.command", "intake.submit", "cases.view", "relay.view", "transparency.view"],
  viewer: ["platform.command", "transparency.view"],
  demo: ["platform.command", "relay.view", "transparency.view"],
};

export interface TavyraAccount {
  id: string;
  name: string;
  role: TavyraRole;
  title: string;
  org: string;
  email: string;
  glyph: string;
  focus: string;
  registered?: boolean;
  emailVerified?: boolean;
}

export const DEMO_ACCOUNTS: TavyraAccount[] = [
  {
    id: "acc-amara", name: "Amara Okonjo", role: "admin",
    title: "Platform Commandant", org: "TAVYRA Command (demo)",
    email: "amara.okonjo@tavyra.demo", glyph: "juris",
    focus: "Governance · identity authority · design system",
  },
  {
    id: "acc-david", name: "David Ssemakula", role: "operator",
    title: "Senior Relay Operator", org: "City Works Cell (demo)",
    email: "david.ssemakula@tavyra.demo", glyph: "steward",
    focus: "Case triage · approvals · connector supervision",
  },
  {
    id: "acc-naomi", name: "Naomi Achieng", role: "analyst",
    title: "Impact Analyst", org: "Insights Unit (demo)",
    email: "naomi.achieng@tavyra.demo", glyph: "vectra",
    focus: "Verification quality · outcome trends",
  },
  {
    id: "acc-observer", name: "Public Observer", role: "viewer",
    title: "Observer", org: "Public access (demo)",
    email: "observer@tavyra.demo", glyph: "relay-core",
    focus: "Published resolutions · platform status",
  },
];

export const TOUR_ACCOUNT: TavyraAccount = {
  id: "acc-tour", name: "Explorer", role: "demo",
  title: "Live-demo explorer", org: "Guided tour (demo)",
  email: "explorer@tavyra.demo", glyph: "relay-core",
  focus: "Read-only showcase · 20-minute session · upgrade any time",
};

export function findDemoAccount(id: string): TavyraAccount | undefined {
  return id === TOUR_ACCOUNT.id ? TOUR_ACCOUNT : DEMO_ACCOUNTS.find((account) => account.id === id);
}

export function can(role: TavyraRole, permission: TavyraPermission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
