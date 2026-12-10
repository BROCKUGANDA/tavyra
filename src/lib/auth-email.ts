import { escapeHtml, sendTavyraEmail, tavyraEmailShell } from "./email";
import { issueEmailToken, type EmailTokenPurpose } from "./email-tokens";

interface EmailMember {
  id: string;
  name: string;
  email: string;
}

export async function sendAuthEmail(member: EmailMember, purpose: EmailTokenPurpose): Promise<string> {
  const token = await issueEmailToken(member.id, purpose);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const actionUrl = `${siteUrl.replace(/\/$/, "")}/api/auth/email/verify?token=${encodeURIComponent(token)}&purpose=${purpose}`;
  const verifying = purpose === "verify";
  const heading = verifying ? "Verify your TAVYRA email" : "Your secure TAVYRA sign-in link";
  const text = `${heading}\n\nOpen this link to ${verifying ? "verify your email and continue to your workspace" : "sign in securely"}:\n${actionUrl}\n\nThis link expires in 30 minutes.`;
  const html = tavyraEmailShell(
    heading,
    `Hello ${escapeHtml(member.name.split(" ")[0])}, use the secure button below to ${verifying ? "verify your email and activate signal submission" : "sign in to your TAVYRA workspace"}.`,
    verifying ? "Verify email" : "Sign in securely",
    actionUrl,
  );
  return sendTavyraEmail({
    to: member.email,
    subject: heading,
    text,
    html,
    idempotencyKey: `tavyra-${purpose}-${member.id}-${Date.now()}`,
  });
}
