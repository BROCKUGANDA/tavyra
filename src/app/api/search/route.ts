import { db } from "@/lib/db";
import { can } from "@/lib/account-catalog";
import { requireAccount } from "@/lib/relay-auth";
import { apiProblem, apiSuccess } from "@/lib/api-response";
import { consumeRateLimit } from "@/lib/server-rate-limit";
import { POLICY_CATALOG } from "@/lib/policy-engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Global search across cases, comments/tags and the policy registry. */
export async function GET(request: Request) {
  const gate = await requireAccount(request);
  if (!gate.ok) return gate.response;
  const { account } = gate;
  const staff = can(account.role, "ops.view");
  if (!staff && !can(account.role, "cases.view")) return apiProblem(403, "Search requires case access.");
  if (!await consumeRateLimit(`search:${account.id}`, 120, 60_000)) {
    return apiProblem(429, "Too many search requests — try again shortly.");
  }
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim();
  if (q.length < 2 || q.length > 100) return apiProblem(422, "Search query must be 2–100 characters.");
  const caseScope = staff ? {} : { ownerId: account.id };
  const [cases, comments] = await Promise.all([
    db.case.findMany({
      where: {
        ...caseScope,
        OR: [
          { ref: { contains: q, mode: "insensitive" } },
          { title: { contains: q, mode: "insensitive" } },
          { location: { contains: q, mode: "insensitive" } },
          { category: { contains: q, mode: "insensitive" } },
          { tags: { some: { tag: { contains: q, mode: "insensitive" } } } },
        ],
      },
      select: {
        id: true, ref: true, title: true, category: true, priority: true, stage: true,
        status: true, location: true, createdAt: true, tags: { select: { tag: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    db.caseComment.findMany({
      where: {
        body: { contains: q, mode: "insensitive" },
        ...(staff ? {} : { visibility: { not: "staff" }, case: { ownerId: account.id } }),
      },
      select: {
        id: true, caseId: true, authorName: true, body: true, visibility: true, createdAt: true,
        case: { select: { ref: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);
  const needle = q.toLowerCase();
  const policies = POLICY_CATALOG
    .filter((policy) => policy.id.toLowerCase().includes(needle) || policy.name.toLowerCase().includes(needle) || policy.actions.some((action) => action.includes(needle)))
    .slice(0, 10)
    .map((policy) => ({ id: policy.id, name: policy.name, scope: policy.scope, risk: policy.risk, requiresApproval: policy.requiresApproval }));

  return apiSuccess({
    query: q,
    scope: staff ? "staff-visible registry" : "own cases",
    cases,
    comments,
    policies,
    counts: { cases: cases.length, comments: comments.length, policies: policies.length },
  });
}
