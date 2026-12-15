import type { ReactNode } from "react";
import { AppShell } from "@/portal/app-shell";
import { Providers } from "@/portal/providers";
import { requireRoutePermission } from "@/lib/server-route-guard";
import { routeById } from "@/lib/route-permissions";

/**
 * /app segment layout (Phase 4).
 *
 * Server-side guard: unauthenticated → /auth. This layout enforces the
 * dashboard gate (platform.command — held by every signed-in user); finer
 * per-route permissions are enforced server-side by each API route and,
 * as UX, by the shell's explained gate. The shell renders the matched page
 * inside the authenticated chrome; `routeId` here is only the fallback
 * identity — AppShell derives the active route from the pathname.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const dashboard = routeById("dashboard");
  if (dashboard) await requireRoutePermission(dashboard);
  return (
    <Providers>
      <AppShell routeId="dashboard">{children}</AppShell>
    </Providers>
  );
}
