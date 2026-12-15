import type { ReactNode } from "react";
import { AppShell } from "@/portal/app-shell";
import { Providers } from "@/portal/providers";
import { requireRoutePermission } from "@/lib/server-route-guard";
import { routeById } from "@/lib/route-permissions";

/**
 * /design-system segment layout (Phase 4, DS spec §19).
 *
 * Commandant-only (`ds.author`): enforced server-side before any DS authoring
 * surface renders. The shell provides the same chrome as /app so the portal
 * feels like one product.
 */
export default async function DesignSystemLayout({ children }: { children: ReactNode }) {
  const overview = routeById("admin/overview");
  if (overview) await requireRoutePermission(overview);
  return (
    <Providers>
      <AppShell routeId="admin/overview">{children}</AppShell>
    </Providers>
  );
}
