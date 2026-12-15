import { db, memberSessionVersion } from "@/lib/db";
import { can } from "@/lib/account-catalog";
import { readSessionChecked } from "@/lib/server-auth";
import { consumeRateLimit } from "@/lib/server-rate-limit";
import { apiProblem, apiSuccess } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {

  const session = await readSessionChecked(request, memberSessionVersion);
  if (!session) return apiProblem(401, "Sign in to open operations.");
  if (!can(session.role, "ops.view")) return apiProblem(403, "Your role does not include operations access.");
  if (!await consumeRateLimit(`operations:read:${session.accountId}`, 120, 60 * 1000)) {
    return apiProblem(429, "Too many operations requests — try again shortly.");
  }

  try {
    const cases = await db.case.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        owner: { select: { id: true, name: true, org: true } },
        events: { orderBy: { createdAt: "desc" }, take: 8 },
        receipt: true,
      },
    });
    return apiSuccess({ cases });
  } catch (error) {
    console.error("[api/operations/cases] GET failed", { code: error instanceof Error ? error.name : "UnknownError" });
    return apiProblem(500, "The operations registry is unavailable — try again shortly.");
  }
}
