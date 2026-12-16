import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { can } from "@/lib/account-catalog";
import { requireAccount } from "@/lib/relay-auth";
import { verifyEventChain } from "@/lib/case-events";
import { apiProblem, apiSuccess } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const gate = await requireAccount(request);
  if (!gate.ok) return gate.response;
  const staff = can(gate.account.role, "ops.view");
  const { id } = await context.params;
  const caseRecord = await db.case.findUnique({
    where: { id },
    include: { events: { orderBy: { sequence: "asc" } } },
  });
  if (!caseRecord) return apiProblem(404, "Case not found.");
  if (!staff && caseRecord.ownerId !== gate.account.id) return apiProblem(403, "You do not have access to this case.");

  const chain = verifyEventChain(caseRecord.events);
  const latestHash = caseRecord.events.at(-1)?.hash ?? null;
  const chainValid = chain.valid && caseRecord.events.length === caseRecord.eventCount && latestHash === caseRecord.latestEventHash;
  let checksumValid: boolean | null = null;
  if (caseRecord.checksum) {
    const expected = createHash("sha256").update(JSON.stringify({
      title: caseRecord.title,
      category: caseRecord.category,
      location: caseRecord.location,
      channel: caseRecord.channel,
      description: caseRecord.description ?? "",
    })).digest("hex");
    checksumValid = expected === caseRecord.checksum;
  }

  return apiSuccess({
    caseId: caseRecord.id,
    ref: caseRecord.ref,
    eventChain: {
      valid: chainValid,
      brokenSequence: chain.brokenSequence ?? null,
      eventCount: caseRecord.events.length,
      expectedEventCount: caseRecord.eventCount,
      latestHash,
    },
    checksum: { stored: caseRecord.checksum, valid: checksumValid },
  });
}
