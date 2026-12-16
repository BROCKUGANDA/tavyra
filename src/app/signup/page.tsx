"use client";
import dynamic from "next/dynamic";
import { RouteSkeleton } from "@tavyra/patterns/loading";
import { useAppNavigate } from "@/portal/app-shell";
import { Providers } from "@/portal/providers";

const AuthView = dynamic(
  () => import("@/portal/views/auth-view").then((m) => ({ default: m.AuthView })),
  { loading: () => <RouteSkeleton variant="dashboard" /> },
);

/** Self-serve registration (Phase 4): real `/signup` route. */
export default function SignupPage() {
  return (
    <Providers>
      <SignupBody />
    </Providers>
  );
}

function SignupBody() {
  const navigate = useAppNavigate();
  return (
    <div className="flex h-dvh overflow-hidden bg-canvas">
      <a href="#tvy-main" className="tvy-skip-link">Skip to main content</a>
      <main id="tvy-main" className="tvy-scrollbox relative flex-1" tabIndex={-1} aria-label="Create a TAVYRA account">
        <div className="mx-auto flex w-full max-w-[1240px] flex-col">
          <AuthView initialMode="signup" onNavigate={navigate} />
        </div>
      </main>
    </div>
  );
}
