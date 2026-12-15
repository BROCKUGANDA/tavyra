import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { can } from "./account-catalog";
import { SESSION_COOKIE, verifySessionToken, type SignedSession } from "./server-auth";
import { hrefFor, type RouteDef } from "./route-permissions";

/**
 * Server-side route guards (Phase 4).
 *
 * The App Router layouts call `requireRoutePermission` before rendering any
 * protected segment: unauthenticated → /auth sign-in surface (with the
 * intended destination preserved by the client gate UX), authenticated but
 * lacking the permission → /app with a `denied` marker the shell explains.
 * Client-side guards in AppShell remain as the friendly layer; this module
 * is the security boundary.
 */

export async function readServerSession(): Promise<SignedSession | null> {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value);
}

export async function requireRoutePermission(route: RouteDef): Promise<SignedSession> {
  const session = await readServerSession();
  if (!session) {
    redirect(`${hrefFor("auth")}?returnTo=${encodeURIComponent(route.id)}`);
  }
  if (route.permission && !can(session.role, route.permission)) {
    redirect(`${hrefFor("dashboard")}?denied=${encodeURIComponent(route.id)}`);
  }
  return session;
}

/** Public routes: signed-in institutional users are bounced to their workspace. */
export async function redirectIfSignedIn(): Promise<void> {
  const session = await readServerSession();
  if (session && session.tier !== "tour") {
    redirect(hrefFor("dashboard"));
  }
}
