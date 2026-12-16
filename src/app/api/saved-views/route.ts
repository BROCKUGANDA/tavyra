import { z } from "zod";
import { db } from "@/lib/db";
import { requireAccount } from "@/lib/relay-auth";
import { apiProblem, apiSuccess } from "@/lib/api-response";
import { consumeRateLimit } from "@/lib/server-rate-limit";
import { BodyLimitError, readLimitedText } from "@/lib/server-request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().trim().min(1).max(60),
  filter: z.record(z.string(), z.unknown()).default({}),
}).strict();

async function memberIdFor(accountId: string): Promise<string | null> {
  const member = await db.member.findUnique({ where: { id: accountId }, select: { id: true } });
  return member?.id ?? null;
}

export async function GET(request: Request) {
  const gate = await requireAccount(request);
  if (!gate.ok) return gate.response;
  const memberId = await memberIdFor(gate.account.id);
  if (!memberId) return apiSuccess({ views: [] });
  const views = await db.savedView.findMany({ where: { memberId }, orderBy: { updatedAt: "desc" }, take: 50 });
  return apiSuccess({
    views: views.map((view) => ({
      ...view,
      filter: (() => { try { return JSON.parse(view.filterJson) as unknown; } catch { return {}; } })(),
    })),
  });
}

export async function POST(request: Request) {
  const gate = await requireAccount(request, { sameOrigin: true });
  if (!gate.ok) return gate.response;
  if (!await consumeRateLimit(`savedviews:write:${gate.account.id}`, 30, 60_000)) {
    return apiProblem(429, "Too many saved-view requests — try again shortly.");
  }
  const memberId = await memberIdFor(gate.account.id);
  if (!memberId) return apiProblem(403, "Saved views require a self-serve contributor account.");
  const contentType = request.headers.get("content-type")?.split(";")[0]?.trim();
  if (contentType !== "application/json") return apiProblem(415, "Expected application/json.");
  let raw: unknown;
  try {
    raw = JSON.parse(await readLimitedText(request, 8_192));
  } catch (error) {
    if (error instanceof BodyLimitError) return apiProblem(413, error.message);
    return apiProblem(400, "Malformed JSON request.");
  }
  const parsed = createSchema.safeParse(raw);
  if (!parsed.success) return apiProblem(422, parsed.error.issues[0]?.message ?? "Invalid saved view.");
  const filterJson = JSON.stringify(parsed.data.filter).slice(0, 4000);
  const view = await db.savedView.upsert({
    where: { memberId_name: { memberId, name: parsed.data.name } },
    create: { memberId, name: parsed.data.name, filterJson },
    update: { filterJson },
  });
  return apiSuccess({ view: { ...view, filter: parsed.data.filter } }, 201);
}

export async function DELETE(request: Request) {
  const gate = await requireAccount(request, { sameOrigin: true });
  if (!gate.ok) return gate.response;
  const memberId = await memberIdFor(gate.account.id);
  if (!memberId) return apiProblem(403, "Saved views require a self-serve contributor account.");
  const id = new URL(request.url).searchParams.get("id")?.trim();
  if (!id) return apiProblem(422, "id query parameter is required.");
  const result = await db.savedView.deleteMany({ where: { id, memberId } });
  return apiSuccess({ deleted: result.count });
}
