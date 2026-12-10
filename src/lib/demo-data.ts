/**
 * TAVYRA — SYNTHETIC DEMONSTRATION DATA.
 *
 * Every value in this module is clearly-labelled demonstration content for
 * exercising the design system. It is NOT live data, NOT an operational
 * dataset, and never presented as one: every consuming surface displays the
 * "SYNTHETIC DEMO DATA" label. The 3D Living Relay and all dashboards are
 * grounded in this dataset — no fabricated live activity is ever shown.
 */

export const DEMO_DATA_LABEL = "SYNTHETIC DEMO DATA";
export const DEMO_DATA_NOTE =
  "All figures, cases, organizations and transactions on this page are clearly-labelled synthetic demonstration content. No live network activity is simulated.";

/* --------------------------------- agents --------------------------------- */

export interface DemoAgent {
  id: string;
  glyph: string;
  name: string;
  role: string;
  status: "active" | "idle" | "degraded" | "offline";
  activeRuns: number;
  queue: number;
  avgDuration: string;
  successRate: number;
  permissions: Array<{ tool: string; scope: string; level: "read" | "draft" | "write" | "consequential" }>;
}

export const DEMO_AGENTS: DemoAgent[] = [
  {
    id: "sera", glyph: "sera", name: "SERA", role: "Signal Intake — language, transcription, normalization", status: "active",
    activeRuns: 2, queue: 3, avgDuration: "1.8s", successRate: 0.94,
    permissions: [
      { tool: "speech.transcribe", scope: "submission audio", level: "read" },
      { tool: "language.detect", scope: "submission text", level: "read" },
      { tool: "report.normalize", scope: "draft report", level: "draft" },
    ],
  },
  {
    id: "orin", glyph: "orin", name: "ORIN", role: "Context Intelligence — classification and severity context", status: "active",
    activeRuns: 1, queue: 1, avgDuration: "2.4s", successRate: 0.91,
    permissions: [
      { tool: "geo.context", scope: "authorized datasets", level: "read" },
      { tool: "incident.classify", scope: "normalized report", level: "draft" },
    ],
  },
  {
    id: "vera", glyph: "vera", name: "VERA", role: "Evidence Assessment — provenance, duplicates, conflicts", status: "active",
    activeRuns: 1, queue: 2, avgDuration: "3.1s", successRate: 0.89,
    permissions: [
      { tool: "evidence.fetch", scope: "case evidence", level: "read" },
      { tool: "evidence.compare", scope: "assessment", level: "draft" },
      { tool: "evidence.verify", scope: "assessment record", level: "write" },
    ],
  },
  {
    id: "juris", glyph: "juris", name: "JURIS", role: "Jurisdiction Resolution — responsible organization lookup", status: "idle",
    activeRuns: 0, queue: 0, avgDuration: "0.9s", successRate: 0.96,
    permissions: [
      { tool: "directory.services", scope: "configured directory", level: "read" },
      { tool: "routing.recommend", scope: "recommendation", level: "draft" },
    ],
  },
  {
    id: "atlas", glyph: "atlas", name: "ATLAS", role: "Action Planning — work-order proposals and dependencies", status: "degraded",
    activeRuns: 1, queue: 4, avgDuration: "4.6s", successRate: 0.82,
    permissions: [
      { tool: "workorder.draft", scope: "case", level: "draft" },
      { tool: "workorder.create", scope: "authorized connector", level: "consequential" },
      { tool: "resources.lookup", scope: "asset registry", level: "read" },
    ],
  },
  {
    id: "steward", glyph: "steward", name: "STEWARD", role: "Resolution Management — deadlines, follow-up, escalation", status: "active",
    activeRuns: 3, queue: 0, avgDuration: "0.7s", successRate: 0.93,
    permissions: [
      { tool: "notify.send", scope: "approved templates", level: "write" },
      { tool: "followup.schedule", scope: "case", level: "write" },
      { tool: "status.retrieve", scope: "external references", level: "read" },
    ],
  },
  {
    id: "vectra", glyph: "vectra", name: "VECTRA", role: "Impact Intelligence — trends, bottlenecks, outcomes", status: "idle",
    activeRuns: 0, queue: 0, avgDuration: "5.2s", successRate: 0.97,
    permissions: [
      { tool: "analytics.aggregate", scope: "authorized aggregates", level: "read" },
      { tool: "impact.snapshot", scope: "metrics", level: "write" },
    ],
  },
];

/* ---------------------------------- cases ---------------------------------- */

export interface DemoCase {
  id: string;
  ref: string;
  title: string;
  category: string;
  priority: "routine" | "elevated" | "critical";
  status: string;
  location: string;
  reporterSafe: boolean;
  assignedOrg?: string;
  updatedAt: string;
  evidenceCount: number;
  confidence: number;
}

export const DEMO_CASES: DemoCase[] = [
  { id: "c-1", ref: "TAV-2026-0412", title: "Flooded access road after overnight storm", category: "Flooding", priority: "critical", status: "Awaiting approval", location: "Kampala · Nakawa Division", reporterSafe: true, assignedOrg: "City Works Authority (demo)", updatedAt: "12:41", evidenceCount: 4, confidence: 0.86 },
  { id: "c-2", ref: "TAV-2026-0411", title: "Broken water point serving market vendors", category: "Water access", priority: "elevated", status: "In review", location: "Kampala · Kasangati", reporterSafe: false, assignedOrg: "Utility Liaison (demo)", updatedAt: "11:58", evidenceCount: 3, confidence: 0.74 },
  { id: "c-3", ref: "TAV-2026-0408", title: "Waste accumulation near school perimeter", category: "Waste", priority: "elevated", status: "Assigned", location: "Dubai · Al Qusais (demo)", reporterSafe: true, assignedOrg: "Municipal Services (demo)", updatedAt: "10:22", evidenceCount: 2, confidence: 0.68 },
  { id: "c-4", ref: "TAV-2026-0405", title: "Street light outage on pedestrian corridor", category: "Infrastructure", priority: "routine", status: "Resolved pending verification", location: "Kampala · Kamwokya", reporterSafe: false, assignedOrg: "City Works Authority (demo)", updatedAt: "09:47", evidenceCount: 5, confidence: 0.92 },
  { id: "c-5", ref: "TAV-2026-0401", title: "Damaged drainage cover — recurring hazard", category: "Infrastructure", priority: "critical", status: "In progress", location: "Dubai · Deira (demo)", reporterSafe: true, assignedOrg: "Infrastructure Ops (demo)", updatedAt: "09:12", evidenceCount: 6, confidence: 0.88 },
  { id: "c-6", ref: "TAV-2026-0398", title: "Community borehole pressure loss", category: "Water access", priority: "routine", status: "Triaging", location: "Kampala · Ntinda", reporterSafe: true, updatedAt: "08:35", evidenceCount: 1, confidence: 0.41 },
];

/* --------------------------------- evidence --------------------------------- */

export const DEMO_PROOF_STAGES = [
  { id: "s1", label: "Original report received", state: "sealed" as const, ref: "TAV-2026-0412", at: "12:02" },
  { id: "s2", label: "Evidence submitted (4 items)", state: "sealed" as const, ref: "EVD-881..884", at: "12:04" },
  { id: "s3", label: "VERA assessment — provenance verified", state: "sealed" as const, ref: "ASM-3301", at: "12:07" },
  { id: "s4", label: "JURIS routing — City Works Authority (demo)", state: "sealed" as const, ref: "RTE-2210", at: "12:09" },
  { id: "s5", label: "ATLAS work-order proposal", state: "sealed" as const, ref: "ACT-5507", at: "12:15" },
  { id: "s6", label: "Human approval", state: "pending" as const, at: "awaiting operator" },
  { id: "s7", label: "Connector execution + receipt", state: "open" as const },
  { id: "s8", label: "Resolution verification", state: "open" as const },
  { id: "s9", label: "Proof Relay commitment", state: "open" as const },
];

export const DEMO_EVIDENCE = [
  { id: "EVD-881", kind: "photo", source: "Resident submission — phone camera", capturedAt: "12:03", status: "verified" as const, confidence: 0.91, checksum: "9f2c…a41" },
  { id: "EVD-882", kind: "photo", source: "Coordinator follow-up visit", capturedAt: "12:20", status: "verified" as const, confidence: 0.84, checksum: "77b0…c92" },
  { id: "EVD-883", kind: "document", source: "Municipal drainage record (demo)", capturedAt: "12:26", status: "unverified" as const, checksum: "3d8e…f07" },
  { id: "EVD-884", kind: "document", source: "Prior incident report — cross-ref", capturedAt: "12:30", status: "conflict" as const, confidence: 0.52, checksum: "b1f4…d33" },
];

export const DEMO_CUSTODY = [
  { actor: "SERA", action: "received and normalized the submission", at: "12:02", hash: "0x9f2c…a41" },
  { actor: "ORIN", action: "classified flooding, severity elevated", at: "12:05", hash: "0x51ab…0e9" },
  { actor: "VERA", action: "correlated 3 prior reports within 400m", at: "12:07", hash: "0xd20c…881" },
  { actor: "JURIS", action: "resolved jurisdiction — City Works Authority (demo)", at: "12:09", hash: "0x77b0…c92" },
  { actor: "ATLAS", action: "prepared work-order proposal ACT-5507", at: "12:15", hash: "0x3d8e…f07" },
];

/* -------------------------------- executions -------------------------------- */

export const DEMO_TRACE = [
  { id: "t1", stage: "Signal intake", agent: "SERA", glyph: "sera", status: "done" as const, tool: "speech.transcribe", ms: 1840 },
  { id: "t2", stage: "Normalization", agent: "SERA", status: "done" as const, ms: 320 },
  { id: "t3", stage: "Context classification", agent: "ORIN", glyph: "orin", status: "done" as const, tool: "geo.context", ms: 2410 },
  { id: "t4", stage: "Evidence assessment", agent: "VERA", glyph: "vera", status: "done" as const, tool: "evidence.compare", ms: 3080 },
  { id: "t5", stage: "Jurisdiction resolution", agent: "JURIS", status: "done" as const, tool: "directory.services", ms: 940 },
  { id: "t6", stage: "Action plan drafted", agent: "ATLAS", glyph: "atlas", status: "active" as const, tool: "workorder.draft", ms: 4600 },
  { id: "t7", stage: "Policy check + approval", agent: "Policy engine", status: "awaiting" as const, note: "consequential — human authorization" },
];

/* ------------------------------- integrations -------------------------------- */

export const DEMO_CONNECTORS = [
  { name: "Municipal GIS (demo)", category: "Geospatial · ArcGIS-compatible", state: "connected" as const, glyphIcon: "geo-globe", latency: "84ms", syncLag: "12s" },
  { name: "City Works CMMS (demo)", category: "Case management", state: "degraded" as const, glyphIcon: "ops-work-order", latency: "412ms", lastError: "TIMEOUT — retry scheduled, outbox retained" },
  { name: "SMS Gateway (demo)", category: "Communications", state: "connected" as const, glyphIcon: "comm-tower", latency: "61ms" },
  { name: "OIDC Identity (demo)", category: "Identity", state: "connected" as const, glyphIcon: "sec-shield", latency: "38ms" },
  { name: "Document Exchange (demo)", category: "Data · SFTP", state: "auth_expired" as const, glyphIcon: "int-database", lastError: "AUTH_EXPIRED — credential rotation required" },
  { name: "MCP Tool Server (demo)", category: "Agent tools", state: "testing" as const, glyphIcon: "int-webhook" },
];

export const DEMO_WEBHOOK = {
  event: "work_order.status_changed",
  signatureValid: true,
  receivedAt: "2026-11-25T09:41:22Z",
  tenantMatch: true,
  payloadPreview: `{
  "event_id": "evt_9f31c2",
  "work_order_id": "WO-CW-88123",
  "external_reference": "ACT-5507",
  "status": "CREW_DISPATCHED",
  "occurred_at": "2026-11-25T09:40:58Z"
}`,
};

/* --------------------------------- blockchain -------------------------------- */

export const DEMO_PROOF_BATCHES = [
  { batch: "PRB-2026-1125-A", chain: "Ethereum · Sepolia testnet (demo)", txHash: "0x7c41…9b2e", state: "confirmed" as const, confirmations: 15, finality: "checkpointed" },
  { batch: "PRB-2026-1125-B", chain: "Solana · devnet (demo)", txHash: "5Kd9…wq2p", state: "submitted" as const, finality: "awaiting vote" },
  { batch: "PRB-2026-1124-C", chain: "Ethereum · Sepolia testnet (demo)", txHash: "0x22aa…71c9", state: "finalized" as const, confirmations: 64 },
];

export const DEMO_MERKLE = {
  root: "0xe3f1c0a9d7b2456019aa8cf3210be9876543210fedcba9876543210fedcba99",
  leaves: ["TAV-2026-0412:ACT", "TAV-2026-0411:ASM", "TAV-2026-0408:RTE", "TAV-2026-0405:RES"],
  path: [
    { level: 0, hash: "0x9f2c…a41", side: "R" as const },
    { level: 1, hash: "0x51ab…0e9", side: "L" as const },
    { level: 2, hash: "0xd20c…881", side: "R" as const },
  ],
};

/* ------------------------------ relay dataset -------------------------------- */

export const DEMO_RELAY_NODES = [
  { id: "n1", label: "Nakawa flooding cluster", kind: "incident" as const, lat: 0.32, lon: 32.63, weight: 0.9 },
  { id: "n2", label: "Kasangati water point", kind: "verified" as const, lat: 0.45, lon: 32.6, weight: 0.6 },
  { id: "n3", label: "Kamwokya corridor", kind: "resolved" as const, lat: 0.34, lon: 32.58, weight: 0.5 },
  { id: "n4", label: "Ntinda borehole", kind: "incident" as const, lat: 0.35, lon: 32.62, weight: 0.4 },
  { id: "n5", label: "Deira drainage", kind: "incident" as const, lat: 25.27, lon: 55.32, weight: 0.8 },
  { id: "n6", label: "Al Qusais waste", kind: "verified" as const, lat: 25.28, lon: 55.4, weight: 0.5 },
  { id: "o1", label: "City Works Authority (demo)", kind: "organization" as const, lat: 0.35, lon: 32.57, weight: 1 },
  { id: "o2", label: "Municipal Services (demo)", kind: "organization" as const, lat: 25.25, lon: 55.3, weight: 0.9 },
  { id: "a1", label: "ATLAS", kind: "agent" as const, lat: 12, lon: 44, weight: 0.7 },
  { id: "a2", label: "VERA", kind: "agent" as const, lat: 8, lon: 100, weight: 0.6 },
  { id: "a3", label: "STEWARD", kind: "agent" as const, lat: 18, lon: -30, weight: 0.6 },
];

export const DEMO_RELAY_LINKS = [
  { id: "l1", from: "n1", to: "o1", kind: "route" as const },
  { id: "l2", from: "n2", to: "n1", kind: "evidence" as const },
  { id: "l3", from: "n3", to: "o1", kind: "route" as const },
  { id: "l4", from: "n4", to: "n1", kind: "evidence" as const },
  { id: "l5", from: "n5", to: "o2", kind: "route" as const },
  { id: "l6", from: "n6", to: "o2", kind: "route" as const },
  { id: "l7", from: "a1", to: "n1", kind: "route" as const },
  { id: "l8", from: "a2", to: "n2", kind: "evidence" as const },
  { id: "l9", from: "a3", to: "n3", kind: "route" as const },
  { id: "l10", from: "o1", to: "n1", kind: "proof" as const },
  { id: "l11", from: "o2", to: "n5", kind: "proof" as const },
];

/* --------------------------------- metrics ----------------------------------- */

export const DEMO_METRICS = [
  { label: "Active cases", value: "47", delta: { value: 6, period: "prev week" }, icon: "ops-clipboard" },
  { label: "Awaiting approval", value: "9", delta: { value: -12, period: "prev week" }, icon: "gov-approval" },
  { label: "In progress", value: "21", delta: { value: 4, period: "prev week" }, icon: "ops-progress" },
  { label: "Verified resolutions", value: "132", delta: { value: 18, period: "prev week" }, icon: "chain-confirm" },
];

export const DEMO_TREND = [
  { week: "W01", reports: 18, resolutions: 9 },
  { week: "W02", reports: 24, resolutions: 15 },
  { week: "W03", reports: 21, resolutions: 17 },
  { week: "W04", reports: 29, resolutions: 22 },
  { week: "W05", reports: 34, resolutions: 25 },
  { week: "W06", reports: 31, resolutions: 29 },
  { week: "W07", reports: 38, resolutions: 33 },
  { week: "W08", reports: 42, resolutions: 36 },
];

export const DEMO_CATEGORY_LOAD = [
  { category: "Flooding", cases: 14 },
  { category: "Water", cases: 11 },
  { category: "Waste", cases: 8 },
  { category: "Infrastructure", cases: 9 },
  { category: "Facilities", cases: 5 },
];

export const DEMO_TIMELINE = [
  { id: "e1", title: "Report received via voice note", meta: "12:02", tone: "info" as const, body: "SERA transcribed, normalized, and prepared the structured report." },
  { id: "e2", title: "Evidence attached (4 items)", meta: "12:04", tone: "neutral" as const },
  { id: "e3", title: "VERA assessment complete", meta: "12:07", tone: "success" as const, body: "Provenance verified; 3 prior reports correlated within 400 m." },
  { id: "e4", title: "JURIS routing resolved", meta: "12:09", tone: "info" as const, body: "City Works Authority (demo) — drainage maintenance mandate." },
  { id: "e5", title: "ATLAS proposal ready — approval required", meta: "12:15", tone: "warning" as const, body: "Consequential external work order. Human authorization pending." },
];

/* ------------------------------- jurisdictions ------------------------------- */

export interface DemoJurisdiction {
  id: string;
  name: string;
  kind: "municipality" | "district" | "corridor";
  authority: string;
  mandates: string[];
  casesOpen: number;
  policyCount: number;
  status: "active" | "provisioning" | "suspended";
}

export const DEMO_JURISDICTIONS: DemoJurisdiction[] = [
  { id: "j-1", name: "Nakawa Division", kind: "municipality", authority: "City Works Authority (demo)", mandates: ["Drainage", "Roads", "Street lighting"], casesOpen: 12, policyCount: 4, status: "active" },
  { id: "j-2", name: "Kasangati Growth Corridor", kind: "corridor", authority: "Utility Liaison (demo)", mandates: ["Water access", "Utility poles"], casesOpen: 6, policyCount: 2, status: "active" },
  { id: "j-3", name: "Kamwokya Pedestrial Network", kind: "district", authority: "City Works Authority (demo)", mandates: ["Lighting", "Walkways"], casesOpen: 9, policyCount: 3, status: "active" },
  { id: "j-4", name: "Deira Infrastructure Zone", kind: "district", authority: "Infrastructure Ops (demo)", mandates: ["Drainage covers", "Road surface"], casesOpen: 11, policyCount: 3, status: "active" },
  { id: "j-5", name: "Al Qusais Community Perimeter", kind: "municipality", authority: "Municipal Services (demo)", mandates: ["Waste collection", "Public facilities"], casesOpen: 5, policyCount: 2, status: "provisioning" },
  { id: "j-6", name: "Ntinda Water Grid", kind: "corridor", authority: "Utility Liaison (demo)", mandates: ["Boreholes", "Pressure mains"], casesOpen: 4, policyCount: 1, status: "suspended" },
];

/* ---------------------------------- policies ---------------------------------- */

export interface DemoPolicy {
  id: string;
  name: string;
  scope: string;
  risk: "advisory" | "reversible" | "consequential";
  requiresApproval: boolean;
  lastReview: string;
  version: string;
}

export const DEMO_POLICIES: DemoPolicy[] = [
  { id: "policy.work_order.external.v3", name: "External work-order creation", scope: "ATLAS · connectors", risk: "consequential", requiresApproval: true, lastReview: "2026-11-18", version: "v3.2" },
  { id: "policy.notify.public.v2", name: "Public notifications", scope: "STEWARD · comms", risk: "reversible", requiresApproval: false, lastReview: "2026-11-02", version: "v2.1" },
  { id: "policy.evidence.anchor.v1", name: "Evidence anchoring", scope: "VERA · proof relay", risk: "reversible", requiresApproval: false, lastReview: "2026-10-28", version: "v1.4" },
  { id: "policy.case.reopen.v2", name: "Case reopening", scope: "operators", risk: "reversible", requiresApproval: true, lastReview: "2026-11-11", version: "v2.0" },
  { id: "policy.disclosure.public.v4", name: "Public disclosure redaction", scope: "transparency", risk: "consequential", requiresApproval: true, lastReview: "2026-11-20", version: "v4.0" },
  { id: "policy.intake.normalize.v1", name: "Submission normalization", scope: "SERA · intake", risk: "advisory", requiresApproval: false, lastReview: "2026-11-08", version: "v1.2" },
];

/* ------------------------------- intake catalog ------------------------------- */

export const DEMO_INTAKE_CHANNELS = [
  { id: "ch-app", name: "Resident app", icon: "comm-message", note: "Structured text form" },
  { id: "ch-sms", name: "SMS short code", icon: "comm-tower", note: "Text entered manually from an SMS" },
  { id: "ch-field", name: "Field coordinator", icon: "sec-eye-scan", note: "Text submitted by a coordinator" },
  { id: "ch-partner", name: "Partner ingest", icon: "int-api", note: "Text copied from a partner record" },
];

export const DEMO_INTAKE_CATEGORIES = [
  "Flooding", "Water access", "Waste", "Infrastructure", "Facilities", "Lighting", "Public safety",
];

export const DEMO_TIERS = [
  {
    id: "tour",
    name: "Explorer tour",
    price: "One click — no signup",
    icon: "a11y-focus",
    tone: "accent" as const,
    body: "The fastest way to see the platform. A 20-minute read-only session showcasing the tour overview, the Living Relay engine and public transparency.",
    includes: ["Guided tour overview", "Living Relay 3D engine", "Public transparency ledger", "Read-only · synthetic data"],
    cta: "Start the tour", view: "auth",
  },
  {
    id: "member",
    name: "Contributor",
    price: "Free account",
    icon: "community-node",
    tone: "success" as const,
    body: "For residents and community coordinators who want to take part: submit signals, follow cases end to end and keep a persistent account.",
    includes: ["Everything in the tour", "Signal intake console", "Case directory + follow-ups", "Persistent account"],
    cta: "Create free account", view: "signup",
  },
  {
    id: "institutional",
    name: "Institutional",
    price: "For relay operators",
    icon: "gov-hierarchy",
    tone: "info" as const,
    body: "For city operations cells, utilities and oversight bodies: the full operations workspace, consequential approvals, proof ledger and analytics.",
    includes: ["Operations workspace", "Approvals + agent fleet", "Proof ledger + integrations", "Jurisdictional governance"],
    cta: "Explore with a demo identity", view: "auth",
  },
];
