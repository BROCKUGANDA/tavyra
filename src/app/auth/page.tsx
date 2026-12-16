"use client";
import dynamic from "next/dynamic";
import { RouteSkeleton } from "@tavyra/patterns/loading";
import { useAppNavigate } from "@/portal/app-shell";
import { Providers } from "@/portal/providers";

const AuthView = dynamic(
  () => import("@/portal/views/auth-view").then((m) => ({ default: m.AuthView })),
  { loading: () => <RouteSkeleton variant="dashboard" /> },
);

/** Sign-in surface (Phase 4): real `/auth` route. */
export default function AuthPage() {
  return (
    <Providers>
      <AuthBody />
    </Providers>
  );
}

function AuthBody() {
  const navigate = useAppNavigate();
  return (
    <div className="flex h-dvh overflow-hidden bg-canvas">
      <a href="#tvy-main" className="tvy-skip-link">Skip to main content</a>
      <main id="tvy-main" className="tvy-scrollbox relative flex-1" tabIndex={-1} aria-label="Sign in to TAVYRA">
        <div className="mx-auto flex w-full max-w-[1240px] flex-col">
          <AuthView initialMode="signin" onNavigate={navigate} />
        </div>
      </main>
    </div>
  );
}
