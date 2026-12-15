"use client";
import { IntakeView } from "@/portal/views/intake";
import { Providers } from "@/portal/providers";
import { AppShell } from "@/portal/app-shell";

/**
 * Citizen submission (Phase 4, PRD §22): real `/report` route.
 * Reuses the intake console; signed-out users see the shell's explained
 * sign-in gate — submitting a signal always requires an account so the
 * case has a verifiable owner.
 */
export default function ReportPage() {
  return (
    <Providers>
      <AppShell routeId="intake">
        <IntakeView />
      </AppShell>
    </Providers>
  );
}
