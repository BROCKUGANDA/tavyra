/**
 * TAVYRA Integration Fabric — agent tool governance + policy enforcement.
 *
 * Every agent owns an explicit tool allowlist (§17). Permissions are never
 * inherited between agents, model output can never widen them, and every
 * invocation passes this layer before reaching a connector. Consequential
 * writes additionally require a recorded human approval.
 */

export type FabricAgent = "SERA" | "ORIN" | "VERA" | "JURIS" | "ATLAS" | "STEWARD" | "VECTRA";

export type ActionClass = "read" | "draft" | "write" | "consequential";

export const FABRIC_AGENTS: FabricAgent[] = ["SERA", "ORIN", "VERA", "JURIS", "ATLAS", "STEWARD", "VECTRA"];

/** Canonical tool names exposed through the fabric. */
export const AGENT_TOOL_ALLOWLIST: Record<FabricAgent, readonly string[]> = {
  SERA: ["speech.transcribe", "speech.synthesize", "translate.text", "submission.create"],
  ORIN: ["gis.geocode", "gis.boundary", "geo.jurisdiction", "context.retrieve", "envdata.read"],
  VERA: ["evidence.fetch", "evidence.verify", "file.analyze", "source.check"],
  JURIS: ["directory.jurisdiction", "directory.organization", "directory.service"],
  ATLAS: ["itsm.search", "itsm.create", "itsm.assign", "itsm.status", "resource.lookup"],
  STEWARD: ["notify.send", "notify.status", "followup.create", "delivery.track"],
  VECTRA: ["analytics.query", "warehouse.read", "report.aggregate"],
};

export const TOOL_ACTION_CLASS: Record<string, ActionClass> = {
  "speech.transcribe": "read",
  "speech.synthesize": "draft",
  "translate.text": "read",
  "submission.create": "write",
  "gis.geocode": "read",
  "gis.boundary": "read",
  "geo.jurisdiction": "read",
  "context.retrieve": "read",
  "envdata.read": "read",
  "evidence.fetch": "read",
  "evidence.verify": "read",
  "file.analyze": "read",
  "source.check": "read",
  "directory.jurisdiction": "read",
  "directory.organization": "read",
  "directory.service": "read",
  "itsm.search": "read",
  "itsm.create": "write",
  "itsm.assign": "consequential",
  "itsm.status": "read",
  "resource.lookup": "read",
  "notify.send": "consequential",
  "notify.status": "read",
  "followup.create": "write",
  "delivery.track": "read",
  "analytics.query": "read",
  "warehouse.read": "read",
  "report.aggregate": "read",
};

export interface PolicyDecision {
  allowed: boolean;
  requiresApproval: boolean;
  actionClass: ActionClass | null;
  reason: string;
}

/**
 * Independent policy check for one tool invocation. No inheritance: the tool
 * must be listed for exactly the invoking agent.
 */
export function authorizeToolInvocation(agent: string, tool: string): PolicyDecision {
  if (!(FABRIC_AGENTS as readonly string[]).includes(agent)) {
    return { allowed: false, requiresApproval: false, actionClass: null, reason: `Unknown agent: ${agent}` };
  }
  const allowlist = AGENT_TOOL_ALLOWLIST[agent as FabricAgent];
  if (!allowlist.includes(tool)) {
    return {
      allowed: false,
      requiresApproval: false,
      actionClass: null,
      reason: `${tool} is not on ${agent}'s allowlist — permissions never transfer between agents`,
    };
  }
  const actionClass = TOOL_ACTION_CLASS[tool] ?? "read";
  return {
    allowed: true,
    requiresApproval: actionClass === "consequential",
    actionClass,
    reason: actionClass === "consequential" ? "Consequential action — recorded human approval required" : "Permitted read/draft/write within allowlist",
  };
}

/** MCP tools resolve to fabric tool names through an explicit binding map. */
export function mcpToolBinding(serverTool: string): string | null {
  const bindings: Record<string, string> = {
    geocode: "gis.geocode",
    reverse_geocode: "gis.geocode",
    send_notification: "notify.send",
    delivery_status: "notify.status",
    itsm_create: "itsm.create",
    itsm_status: "itsm.status",
    itsm_search: "itsm.search",
  };
  return bindings[serverTool] ?? null;
}
