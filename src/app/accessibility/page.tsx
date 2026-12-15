"use client";
import { AccessibilityView } from "@/portal/views/component-views";
import { Providers } from "@/portal/providers";
import { AppShell } from "@/portal/app-shell";

/** Public accessibility statement (Phase 4): real `/accessibility` route inside providers + shell chrome. */
export default function Page() {
  return (
    <Providers>
      <AppShell routeId="accessibility">
        <AccessibilityView />
      </AppShell>
    </Providers>
  );
}
