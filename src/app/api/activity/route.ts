import { db } from "@/lib/db";
import { can } from "@/lib/account-catalog";
import { requireAccount } from "@/lib/relay-auth";
import { apiProblem, apiSuccess } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Recent activity feed — staff see the registry, members see their own cases. */
export async function GET(request: Request) {
  const gate = await requireAccount(request);
  if (!gate.ok) return gate.response;
  const { account } = gate;
  const staff = can(account.role, "ops.view");
  if (!staff && !can(account.role, "cases.view")) return apiProblem(403, "Activity requires case access.");
  const limit = Math.min(100, Math.max(1, Number(new URL(request.url).searchParams.get("limit") ?? "40") || 40));
  const events = await db.caseEvent.findMany({
    where: staff ? {} : { case: { ownerId: account.id } },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true, sequence: true, actor: true, action: true, detail: true, tool: true, createdAt: true,
      case: { select: { id: true, ref: true, title: true, stage: true, priority: true, status: true } },
    },
  });
  return apiSuccess({
    scope: staff ? "staff-visible registry" : "own cases",
    activity: events.map((event) => ({
      ...event,
      detail: event.detail ? event.detail.slice(0, 240) : null,
    })),
  });
}
