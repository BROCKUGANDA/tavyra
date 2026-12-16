/**
 * TAVYRA policy engine — one registry for every governed action.
 *
 * Routes and UI simulations evaluate actions here before mutating state.
 * The registry is deterministic and versioned so an action's decision can
 * be reproduced from the policy id alone.
 */
import type { TavyraRole } from "./account-catalog";

export type PolicyRisk = "advisory" | "reversible" | "consequential";

export type GovernedAction =
  | "intake.preview"
  | "intake.submit"
  | "case.assign"
  | "case.priority.override"
  | "case.set_due"
  | "case.escalate"
  | "case.reopen"
  | "case.archive"
  | "case.comment.staff"
  | "case.comment.reporter"
  | "case.evidence.add"
  | "case.link"
  | "case.feedback"
  | "case.export"
  | "case.notify"
  | "case.delete"
  | "workorder.execute"
  | "webhook.retry"
  | "account.export";

export interface PolicyDefinition {
  id: string;
  name: string;
  scope: string;
  risk: PolicyRisk;
  requiresApproval: boolean;
  version: string;
  lastReview: string;
  actions: GovernedAction[];
  rolesAllowed: TavyraRole[];
  description: string;
}

export const POLICY_CATALOG: PolicyDefinition[] = [
  {
    id: "policy.intake.normalize.v1",
    name: "Submission normalization & preview",
    scope: "SERA · intake",
    risk: "advisory",
    requiresApproval: false,
    version: "v1.2",
    lastReview: "2026-11-08",
    actions: ["intake.preview", "intake.submit"],
    rolesAllowed: ["admin", "operator", "member"],
    description: "Deterministic normalization, privacy redaction and risk scoring never leave the relay unrecorded on submit.",
  },
  {
    id: "policy.case.assign.v1",
    name: "Case assignment",
    scope: "operators · triage",
    risk: "reversible",
    requiresApproval: false,
    version: "v1.0",
    lastReview: "2026-12-16",
    actions: ["case.assign", "case.set_due"],
    rolesAllowed: ["admin", "operator", "analyst"],
    description: "Staff may assign a case to an operator or team and set an SLA due date; every change appends a chained event.",
  },
  {
    id: "policy.case.priority.v1",
    name: "Priority override & escalation",
    scope: "operators · triage",
    risk: "reversible",
    requiresApproval: false,
    version: "v1.0",
    lastReview: "2026-12-16",
    actions: ["case.priority.override", "case.escalate"],
    rolesAllowed: ["admin", "operator"],
    description: "Priority overrides and escalations are recorded with the acting operator and reason.",
  },
  {
    id: "policy.case.reopen.v2",
    name: "Case reopening",
    scope: "operators",
    risk: "reversible",
    requiresApproval: true,
    version: "v2.0",
    lastReview: "2026-11-11",
    actions: ["case.reopen"],
    rolesAllowed: ["admin", "operator"],
    description: "A resolved case can be reopened into evidence review; the reopen count and reason are audited.",
  },
  {
    id: "policy.case.archive.v1",
    name: "Case archival",
    scope: "command",
    risk: "reversible",
    requiresApproval: false,
    version: "v1.0",
    lastReview: "2026-12-16",
    actions: ["case.archive"],
    rolesAllowed: ["admin"],
    description: "Archiving removes a case from active queues without deleting its hash-chained record.",
  },
  {
    id: "policy.comment.staff.v1",
    name: "Staff case comments",
    scope: "operators · analysts",
    risk: "reversible",
    requiresApproval: false,
    version: "v1.0",
    lastReview: "2026-12-16",
    actions: ["case.comment.staff"],
    rolesAllowed: ["admin", "operator", "analyst"],
    description: "Staff comments are visible to staff and, when marked participants, to the reporter.",
  },
  {
    id: "policy.evidence.add.v1",
    name: "Evidence metadata registration",
    scope: "case participants",
    risk: "reversible",
    requiresApproval: false,
    version: "v1.0",
    lastReview: "2026-12-16",
    actions: ["case.evidence.add", "case.link", "case.feedback", "case.comment.reporter"],
    rolesAllowed: ["admin", "operator", "member"],
    description: "Evidence metadata, case links and reporter feedback are stored without claiming provenance verification.",
  },
  {
    id: "policy.case.export.v1",
    name: "Case registry export",
    scope: "staff · reporting",
    risk: "reversible",
    requiresApproval: false,
    version: "v1.0",
    lastReview: "2026-12-16",
    actions: ["case.export"],
    rolesAllowed: ["admin", "operator", "analyst", "member"],
    description: "Members export their own cases; staff export the staff-visible registry as CSV or JSON.",
  },
  {
    id: "policy.notify.public.v2",
    name: "Case status notification",
    scope: "STEWARD · comms",
    risk: "reversible",
    requiresApproval: false,
    version: "v2.1",
    lastReview: "2026-11-02",
    actions: ["case.notify"],
    rolesAllowed: ["admin", "operator"],
    description: "Resolution emails are sent only when the reporter has verified email and enabled notifications.",
  },
  {
    id: "policy.work_order.external.v3",
    name: "External work-order creation",
    scope: "ATLAS · connectors",
    risk: "consequential",
    requiresApproval: true,
    version: "v3.2",
    lastReview: "2026-11-18",
    actions: ["workorder.execute"],
    rolesAllowed: ["admin", "operator"],
    description: "Consequential work-order dispatch requires human approval before execution.",
  },
  {
    id: "policy.webhook.retry.v1",
    name: "Webhook delivery replay",
    scope: "integration fabric",
    risk: "reversible",
    requiresApproval: false,
    version: "v1.0",
    lastReview: "2026-12-16",
    actions: ["webhook.retry"],
    rolesAllowed: ["admin", "operator"],
    description: "Failed outbound webhook deliveries may be requeued by integration managers; attempts remain bounded.",
  },
  {
    id: "policy.disclosure.public.v4",
    name: "Public disclosure redaction",
    scope: "transparency",
    risk: "consequential",
    requiresApproval: true,
    version: "v4.0",
    lastReview: "2026-11-20",
    actions: ["case.delete"],
    rolesAllowed: ["admin"],
    description: "Deleting case records is not exposed by default; any future disclosure requires command approval.",
  },
  {
    id: "policy.data.export.v1",
    name: "Account data export",
    scope: "identity · privacy",
    risk: "reversible",
    requiresApproval: false,
    version: "v1.0",
    lastReview: "2026-12-16",
    actions: ["account.export"],
    rolesAllowed: ["admin", "operator", "analyst", "member", "viewer", "demo"],
    description: "Members may export their own account data; demo and tour identities receive an explanatory empty envelope.",
  },
];

export interface PolicyDecision {
  action: GovernedAction | string;
  allowed: boolean;
  requiresApproval: boolean;
  policyId: string | null;
  policyName: string | null;
  risk: PolicyRisk | null;
  reason: string;
}

export function evaluatePolicy(action: GovernedAction | string, role: TavyraRole): PolicyDecision {
  const policy = POLICY_CATALOG.find((candidate) => candidate.actions.includes(action as GovernedAction));
  if (!policy) {
    return {
      action,
      allowed: false,
      requiresApproval: true,
      policyId: null,
      policyName: null,
      risk: null,
      reason: `No policy is registered for "${action}"; the relay fails closed.`,
    };
  }
  if (!policy.rolesAllowed.includes(role)) {
    return {
      action,
      allowed: false,
      requiresApproval: policy.requiresApproval,
      policyId: policy.id,
      policyName: policy.name,
      risk: policy.risk,
      reason: `Role "${role}" is not granted by ${policy.id}.`,
    };
  }
  return {
    action,
    allowed: true,
    requiresApproval: policy.requiresApproval,
    policyId: policy.id,
    policyName: policy.name,
    risk: policy.risk,
    reason: policy.requiresApproval
      ? `Allowed by ${policy.id}; a human approval must be recorded before execution.`
      : `Allowed by ${policy.id} (${policy.version}).`,
  };
}

export function simulatePolicy(action: string, role: TavyraRole): PolicyDecision {
  return evaluatePolicy(action, role);
}
