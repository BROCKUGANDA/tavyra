"use client";

import { useEffect, useId } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const fallbackRef = useId();
  useEffect(() => {
    console.error("[tavyra/ui] render failed", { digest: error.digest, reference: fallbackRef });
  }, [error.digest, fallbackRef]);

  return (
    <main id="tvy-main" className="tvy-scrollbox flex min-h-dvh items-center justify-center bg-canvas p-4" tabIndex={-1}>
      <section className="w-full max-w-[640px] rounded-[var(--tvy-radius-lg)] border border-crit-line bg-panel p-6 text-ink">
        <p className="tvy-micro text-ink-3">TAVYRA · UNEXPECTED_ERROR</p>
        <h1 className="tvy-h2 mt-2">Something went wrong</h1>
        <p className="tvy-body-s mt-3 text-ink-2">
          The page could not finish loading. Your saved cases are unaffected. Retry the view; if the problem continues,
          share diagnostic reference {error.digest ?? fallbackRef} with support.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={reset} className="tvy-focus-ring rounded-[var(--tvy-radius-md)] bg-[var(--tvy-color-action-primary)] px-4 py-2 text-sm font-semibold text-[var(--tvy-color-text-onaccent)]">
            Try again
          </button>
          <button type="button" onClick={() => { window.location.hash = "/landing"; window.location.reload(); }} className="tvy-focus-ring rounded-[var(--tvy-radius-md)] border border-line px-4 py-2 text-sm font-medium text-ink">
            Back to home
          </button>
        </div>
      </section>
    </main>
  );
}
