import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ROLE_META, type TavyraAccount } from "@/lib/account-catalog";
import { consumeEmailToken, type EmailTokenPurpose } from "@/lib/email-tokens";
import { SESSION_TTL_SECONDS, createSessionToken, deviceResumeCookie, requestIp, sessionCookie } from "@/lib/server-auth";
import { consumeRateLimit } from "@/lib/server-rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function memberAccount(member: {
  id: string; name: string; email: string; org: string | null; glyph: string; emailVerifiedAt: Date | null;
}): TavyraAccount {
  return {
    id: member.id,
    name: member.name,
    role: "member",
    title: "Community contributor",
    org: member.org || "Independent contributor",
    email: member.email,
    glyph: member.glyph,
    focus: "Signal intake · case directory · Living Relay",
    registered: true,
    emailVerified: !!member.emailVerifiedAt,
  };
}

function siteOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured && !configured.includes("localhost") && !configured.includes("127.0.0.1")) return configured.replace(/\/$/, "");
  return new URL(request.url).origin;
}

export async function GET(request: Request) {
  if (!await consumeRateLimit(`email-verify:${requestIp(request)}`, 30, 15 * 60 * 1000)) {
    return NextResponse.redirect(`${siteOrigin(request)}/?email_error=rate_limit#/auth`);
  }
  const url = new URL(request.url);
  const token = url.searchParams.get("token") ?? "";
  const purpose = url.searchParams.get("purpose");
  if (purpose !== "verify" && purpose !== "recover") {
    return NextResponse.redirect(`${siteOrigin(request)}/?email_error=invalid#/auth`);
  }

  const member = await consumeEmailToken(token, purpose as EmailTokenPurpose);
  if (!member) return NextResponse.redirect(`${siteOrigin(request)}/?email_error=expired#/auth`);

  const deviceSecret = randomBytes(32).toString("hex");
  const updated = await db.member.update({
    where: { id: member.id },
    data: {
      emailVerifiedAt: member.emailVerifiedAt ?? new Date(),
      deviceTokenHash: createHash("sha256").update(deviceSecret).digest("hex"),
    },
  });
  const account = memberAccount(updated);
  const sessionToken = createSessionToken(account.id, account.role, SESSION_TTL_SECONDS);
  const response = NextResponse.redirect(`${siteOrigin(request)}/?email_verified=1#/dashboard`, 303);
  response.headers.append("Set-Cookie", sessionCookie(sessionToken, SESSION_TTL_SECONDS));
  response.headers.append("Set-Cookie", deviceResumeCookie(deviceSecret));
  response.headers.set("Cache-Control", "no-store");
  return response;
}
