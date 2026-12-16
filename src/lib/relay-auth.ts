import type { NextResponse } from "next/server";
import { can, findDemoAccount, type TavyraAccount, type TavyraPermission } from "./account-catalog";
import { db, memberSessionVersion } from "./db";
import { isSameOrigin, readSessionChecked, type SignedSession } from "./server-auth";
import { apiProblem } from "./api-response";

export interface ResolvedAccount {
  session: SignedSession;
  account: TavyraAccount;
}

/**
 * Resolve the signed-in account for a route handler. Demo/tour identities are
 * resolved from the synthetic directory; self-serve accounts from Member.
 */
export async function resolveAccount(request: Request): Promise<ResolvedAccount | null> {
  const session = await readSessionChecked(request, memberSessionVersion);
  if (!session) return null;
  const demo = findDemoAccount(session.accountId);
  if (demo && demo.role === session.role) return { session, account: demo };
  const member = await db.member.findUnique({ where: { id: session.accountId } });
  if (!member) return null;
  return {
    session,
    account: {
      id: member.id,
      name: member.name,
      role: "member",
      title: "Community contributor",
      org: member.org || "Independent contributor",
      email: member.email,
      glyph: member.glyph,
      focus: "Signal intake · case directory · Living Relay",
      registered: true,
      emailVerified: Boolean(member.emailVerifiedAt),
    },
  };
}

export type AccountGate =
  | ({ ok: true } & ResolvedAccount)
  | { ok: false; response: NextResponse };

export async function requireAccount(
  request: Request,
  options: { sameOrigin?: boolean; message?: string } = {},
): Promise<AccountGate> {
  if (options.sameOrigin && !isSameOrigin(request)) {
    return { ok: false, response: apiProblem(403, "Cross-origin requests are not allowed.") };
  }
  const resolved = await resolveAccount(request);
  if (!resolved) return { ok: false, response: apiProblem(401, "Sign in to continue.") };
  return { ok: true, ...resolved };
}

export async function requirePermissionAccount(
  request: Request,
  permission: TavyraPermission,
  options: { sameOrigin?: boolean; message?: string } = {},
): Promise<AccountGate> {
  const gate = await requireAccount(request, options);
  if (!gate.ok) return gate;
  if (!can(gate.account.role, permission)) {
    return {
      ok: false,
      response: apiProblem(403, options.message ?? "Your role does not include this capability."),
    };
  }
  return gate;
}

export function isStaff(account: TavyraAccount): boolean {
  return can(account.role, "ops.view");
}

export function isOpsApprover(account: TavyraAccount): boolean {
  return can(account.role, "ops.approve");
}
