import { z } from "zod";
import { POLICY_CATALOG, evaluatePolicy, simulatePolicy } from "@/lib/policy-engine";
import { requireAccount } from "@/lib/relay-auth";
import { apiProblem, apiSuccess } from "@/lib/api-response";
import { BodyLimitError, readLimitedText } from "@/lib/server-request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const simulateSchema = z.object({
  action: z.string().trim().min(2).max(80),
}).strict();

export async function GET(request: Request) {
  const gate = await requireAccount(request);
  if (!gate.ok) return gate.response;
  return apiSuccess({
    role: gate.account.role,
    policies: POLICY_CATALOG,
    decisions: POLICY_CATALOG.flatMap((policy) => policy.actions.map((action) => evaluatePolicy(action, gate.account.role))),
  });
}

export async function POST(request: Request) {
  const gate = await requireAccount(request, { sameOrigin: true });
  if (!gate.ok) return gate.response;
  const contentType = request.headers.get("content-type")?.split(";")[0]?.trim();
  if (contentType !== "application/json") return apiProblem(415, "Expected application/json.");
  let raw: unknown;
  try {
    raw = JSON.parse(await readLimitedText(request, 4_096));
  } catch (error) {
    if (error instanceof BodyLimitError) return apiProblem(413, error.message);
    return apiProblem(400, "Malformed JSON request.");
  }
  const parsed = simulateSchema.safeParse(raw);
  if (!parsed.success) return apiProblem(422, parsed.error.issues[0]?.message ?? "Provide an action to simulate.");
  const decision = simulatePolicy(parsed.data.action, gate.account.role);
  return apiSuccess({ decision, simulated: true });
}
