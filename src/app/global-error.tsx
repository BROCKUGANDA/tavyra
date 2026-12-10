"use client";

import { useEffect } from "react";
import "./globals.css";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[tavyra/global] render failed", { digest: error.digest });
  }, [error.digest]);

  return (
    <html lang="en" data-theme="abyss" data-motion="off">
      <body>
        <main className="flex min-h-dvh items-center justify-center bg-canvas p-6 text-ink">
          <div className="max-w-[520px] rounded-[var(--tvy-radius-lg)] border border-crit-line bg-panel p-6">
            <p className="tvy-micro text-ink-3">TAVYRA · UNEXPECTED_ERROR</p>
            <h1 className="tvy-h2 mt-2">The interface could not start</h1>
            <p className="tvy-body-s mt-3 text-ink-2">
              Your saved cases are unaffected. Retry the interface. If the problem continues, share diagnostic reference {error.digest ?? "unavailable"} with support.
            </p>
            <button type="button" onClick={reset} className="tvy-focus-ring mt-5 rounded-[var(--tvy-radius-md)] bg-[var(--tvy-color-action-primary)] px-4 py-2 text-sm font-semibold text-[var(--tvy-color-text-onaccent)]">
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
