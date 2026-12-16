import { db } from "@/lib/db";
import { can } from "@/lib/account-catalog";
import { requireAccount } from "@/lib/relay-auth";
import { apiProblem, apiSuccess } from "@/lib/api-response";
import { computeSlaState } from "@/lib/relay-intel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export interface NotificationItem {
  id: string;
  kind: "sla_overdue" | "sla_due_soon" | "unassigned" | "feedback_request" | "recent_resolution";
  severity: "critical" | "warning" | "info";
  title: string;
  body: string;
  caseId: string;
  caseRef: string;
  createdAt: string;
}

/** Derived notification inbox — no fake unread state; every item is actionable now. */
export async function GET(request: Request) {
  const gate = await requireAccount(request);
  if (!gate.ok) return gate.response;
  const { account } = gate;
  const staff = can(account.role, "ops.view");
  if (!staff && !can(account.role, "cases.view")) return apiProblem(403, "Notifications require case access.");
  const now = new Date();
  const notifications: NotificationItem[] = [];

  const cases = await db.case.findMany({
    where: staff ? { archivedAt: null } : { ownerId: account.id, archivedAt: null },
    orderBy: { createdAt: "desc" },
    take: 500,
    select: {
      id: true, ref: true, title: true, stage: true, priority: true, status: true,
      assignedToId: true, assignedTeam: true, dueAt: true, executedAt: true, archivedAt: true, createdAt: true,
      feedback: { where: { memberId: account.id }, select: { id: true } },
    },
  });

  for (const item of cases) {
    const sla = computeSlaState({ stage: item.stage, dueAt: item.dueAt, executedAt: item.executedAt, archivedAt: item.archivedAt }, now);
    if (staff && sla.state === "overdue") {
      notifications.push({
        id: `sla-overdue-${item.id}`, kind: "sla_overdue", severity: "critical",
        title: `SLA overdue · ${item.ref}`, body: `${item.title} · ${item.priority} priority is past its SLA due date.`,
        caseId: item.id, caseRef: item.ref, createdAt: (item.dueAt ?? now).toISOString(),
      });
    } else if (staff && sla.state === "due_soon") {
      notifications.push({
        id: `sla-due-${item.id}`, kind: "sla_due_soon", severity: "warning",
        title: `SLA due soon · ${item.ref}`, body: `${item.title} · ${Math.max(0, sla.remainingMinutes ?? 0)} minutes remaining.`,
        caseId: item.id, caseRef: item.ref, createdAt: now.toISOString(),
      });
    }
    if (staff && item.stage !== "resolved" && !item.assignedToId && !item.assignedTeam) {
      notifications.push({
        id: `unassigned-${item.id}`, kind: "unassigned", severity: "info",
        title: `Unassigned case · ${item.ref}`, body: `${item.title} has no operator or team assigned.`,
        caseId: item.id, caseRef: item.ref, createdAt: item.createdAt.toISOString(),
      });
    }
    if (!staff && ["executed", "resolved"].includes(item.stage) && (!item.feedback || item.feedback.length === 0)) {
      notifications.push({
        id: `feedback-${item.id}`, kind: "feedback_request", severity: "info",
        title: `Rate the resolution · ${item.ref}`, body: `Tell the relay how ${item.title} was handled (1–5 rating).`,
        caseId: item.id, caseRef: item.ref, createdAt: item.createdAt.toISOString(),
      });
    }
    if (!staff && item.stage === "resolved") {
      notifications.push({
        id: `resolved-${item.id}`, kind: "recent_resolution", severity: "info",
        title: `Case resolved · ${item.ref}`, body: `${item.title} has a verified resolution.`,
        caseId: item.id, caseRef: item.ref, createdAt: item.createdAt.toISOString(),
      });
    }
  }

  const order = { critical: 0, warning: 1, info: 2 } as const;
  notifications.sort((a, b) => order[a.severity] - order[b.severity] || b.createdAt.localeCompare(a.createdAt));
  const counts = {
    critical: notifications.filter((item) => item.severity === "critical").length,
    warning: notifications.filter((item) => item.severity === "warning").length,
    info: notifications.filter((item) => item.severity === "info").length,
  };
  return apiSuccess({ notifications: notifications.slice(0, 40), counts, generatedAt: now.toISOString() });
}
