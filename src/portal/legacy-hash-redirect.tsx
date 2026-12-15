"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { hrefFor, remapLegacyId, routeById } from "@/lib/route-permissions";

/**
 * Back-compat shim (Phase 4): legacy hash URLs (`#/cases`, `#/admin/icons`)
 * redirect to their real App Router paths. In-page anchors (`#tvy-main`,
 * section ids) are untouched — only hashes matching a known legacy route id
 * redirect, using replace so Back doesn't bounce through the hash.
 */
export function LegacyHashRedirect() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const apply = () => {
      const raw = window.location.hash.replace(/^#\/?/, "");
      if (!raw) return;
      if (document.getElementById(raw)) return; // in-page anchor, not a route
      const id = remapLegacyId(raw);
      if (!routeById(id)) return; // unknown hash: leave it (landing handles unknowns)
      const href = hrefFor(id);
      if (pathname !== href) {
        router.replace(href);
      }
    };
    apply();
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
  }, [pathname, router]);

  return null;
}
