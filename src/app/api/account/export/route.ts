import { db } from "@/lib/db";
import { requireAccount } from "@/lib/relay-auth";
import { apiProblem, apiSuccess } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Member data export (JSON download) — cases, events, comments, evidence, feedback, saved views. */
export async function GET(request: Request) {
  const gate = await requireAccount(request);
  if (!gate.ok) return gate.response;
  const member = await db.member.findUnique({
    where: { id: gate.account.id },
    select: {
      id: true, name: true, email: true, org: true, glyph: true, emailVerifiedAt: true,
      notifyOnResolution: true, notifyOnComment: true, language: true, timezone: true, createdAt: true,
    },
  });
  if (!member) {
    if (gate.account.role === "member") return apiProblem(404, "Account not found.");
    const response = apiSuccess({
      generatedAt: new Date().toISOString(),
      account: { id: gate.account.id, name: gate.account.name, role: gate.account.role, syntheticDemo: true },
      cases: [],
      note: "Synthetic demo identities have no persistent personal records to export.",
    });
    response.headers.set("Content-Disposition", `attachment; filename="tavyra-account-export-${gate.account.id}.json"`);
    return response;
  }
  const [cases, savedViews] = await Promise.all([
    db.case.findMany({
      where: { ownerId: member.id },
      include: {
        events: { orderBy: { sequence: "asc" } },
        comments: { orderBy: { createdAt: "desc" } },
        tags: true,
        evidence: true,
        feedback: true,
        links: { include: { linkedCase: { select: { ref: true, title: true } } } },
        receipt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    db.savedView.findMany({ where: { memberId: member.id }, orderBy: { createdAt: "desc" } }),
  ]);
  const response = apiSuccess({
    generatedAt: new Date().toISOString(),
    account: member,
    counts: { cases: cases.length, events: cases.reduce((sum, item) => sum + item.events.length, 0), savedViews: savedViews.length },
    cases,
    savedViews: savedViews.map((view) => ({
      ...view,
      filter: (() => { try { return JSON.parse(view.filterJson) as unknown; } catch { return {}; } })(),
    })),
  });
  response.headers.set("Content-Disposition", `attachment; filename="tavyra-account-export-${member.id}.json"`);
  return response;
}
