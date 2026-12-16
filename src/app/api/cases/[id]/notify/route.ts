import { db } from "@/lib/db";
import { can } from "@/lib/account-catalog";
import { requireAccount } from "@/lib/relay-auth";
import { appendCaseEventTx } from "@/lib/case-mutations";
import { apiProblem, apiSuccess } from "@/lib/api-response";
import { consumeRateLimit } from "@/lib/server-rate-limit";
import { escapeHtml, sendTavyraEmail, tavyraEmailShell } from "@/lib/email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const gate = await requireAccount(request, { sameOrigin: true });
  if (!gate.ok) return gate.response;
  if (!can(gate.account.role, "ops.view")) return apiProblem(403, "Sending case updates requires operations access.");
  if (!await consumeRateLimit(`case:notify:${gate.account.id}`, 20, 10 * 60_000)) {
    return apiProblem(429, "Notification limit reached — try again later.");
  }
  const { id } = await context.params;
  const caseRecord = await db.case.findUnique({
    where: { id },
    include: { owner: { select: { id: true, name: true, email: true, emailVerifiedAt: true, notifyOnResolution: true } } },
  });
  if (!caseRecord) return apiProblem(404, "Case not found.");
  const owner = caseRecord.owner;
  if (!owner?.emailVerifiedAt) return apiProblem(422, "The reporter has not verified an email address.");
  if (!owner.notifyOnResolution) return apiProblem(409, "The reporter has disabled resolution notifications.");
  if (!caseRecord.resolution && !["executed", "resolved"].includes(caseRecord.stage)) {
    return apiProblem(409, "A status notification is only sent after execution or resolution.");
  }
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
  const trackUrl = `${siteUrl}/track/${encodeURIComponent(caseRecord.ref)}`;
  const statusLine = caseRecord.resolution
    ? `Your report ${caseRecord.ref} has a verified resolution: ${caseRecord.resolution}`
    : `Your report ${caseRecord.ref} has been executed and is awaiting final verification.`;
  const subject = caseRecord.resolution ? `TAVYRA case ${caseRecord.ref} resolved` : `TAVYRA case ${caseRecord.ref} update`;
  const text = `Hello ${owner.name.split(" ")[0]},\n\n${statusLine}\n\nTrack this case: ${trackUrl}\n\nYou can change notification preferences from your TAVYRA account.`;
  let emailId: string;
  try {
    emailId = await sendTavyraEmail({
      to: owner.email,
      subject,
      text,
      html: tavyraEmailShell(
        subject,
        `${escapeHtml(owner.name.split(" ")[0])}, ${escapeHtml(statusLine)}`,
        "Open case tracker",
        trackUrl,
      ),
      idempotencyKey: `tavyra-case-${caseRecord.id}-${caseRecord.stage}`,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Email provider unavailable.";
    return apiProblem(503, message.includes("RESEND_API_KEY") ? "Email delivery is not configured." : "The email provider rejected the notification.");
  }

  await db.$transaction(async (tx) => {
    await appendCaseEventTx(tx, id, {
      actor: gate.account.name,
      action: "Reporter notified by email",
      tool: "case.notify",
      detail: `Notification sent to the verified reporter address (provider id ${emailId.slice(0, 36)}).`,
    });
  }).catch(() => undefined);

  return apiSuccess({ sent: true, providerId: emailId });
}
