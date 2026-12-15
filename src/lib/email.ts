interface SendTavyraEmailInput {
  to: string;
  subject: string;
  text: string;
  html: string;
  idempotencyKey: string;
}

export async function sendTavyraEmail(input: SendTavyraEmailInput): Promise<string> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM || "TAVYRA <contact@securevoiceai.me>";
  if (!apiKey) throw new Error("RESEND_API_KEY is not configured.");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": input.idempotencyKey,
    },
    body: JSON.stringify({
      from,
      to: [input.to],
      subject: input.subject,
      text: input.text,
      html: input.html,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const payload = await response.json().catch(() => null) as { id?: string; message?: string; name?: string } | null;
  if (!response.ok || !payload?.id) {
    throw new Error(payload?.message || "Resend rejected the email request.");
  }
  return payload.id;
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] ?? character);
}

export function tavyraEmailShell(heading: string, body: string, actionLabel: string, actionUrl: string): string {
  return `<!doctype html>
<html><body style="margin:0;background:#07151C;color:#FCFDFB;font-family:Arial,sans-serif">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#07151C">
    <tr><td align="center" style="padding:32px 16px">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#0D2831;border:1px solid #183B43;border-radius:16px">
        <tr><td style="padding:28px">
          <p style="margin:0;color:#27D5BF;font-size:13px;letter-spacing:3px;font-weight:bold">TAVYRA · AI AZIMARA</p>
          <h1 style="margin:20px 0 12px;font-size:26px;line-height:1.25">${escapeHtml(heading)}</h1>
          <p style="margin:0;color:#F4F2EB;font-size:15px;line-height:1.6">${body}</p>
          <p style="margin:28px 0"><a href="${escapeHtml(actionUrl)}" style="display:inline-block;background:#27D5BF;color:#07151C;text-decoration:none;font-weight:bold;font-size:15px;padding:13px 20px;border-radius:10px">${escapeHtml(actionLabel)}</a></p>
          <p style="margin:0;color:#95A9B1;font-size:12px;line-height:1.6">This secure link expires in 30 minutes. If you did not request it, ignore this email. Never share this link.</p>
        </td></tr>
      </table>
      <p style="margin:18px 0 0;color:#95A9B1;font-size:11px">Intelligence in Motion. · TAVYRA by AI AZIMARA</p>
    </td></tr>
  </table>
</body></html>`;
}
