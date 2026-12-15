"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Providers } from "@/portal/providers";
import { AppShell } from "@/portal/app-shell";
import { ErrorState } from "@/ds/errors";
import { TvCard } from "@/ds/primitives";

/**
 * Public case tracking (Phase 4, PRD §22): `/track/[reference]`.
 *
 * Privacy-safe by construction: the lookup runs through the authenticated
 * cases API (owner-scoped server-side), so a reference alone never reveals
 * another member's case. Unknown/other-owner references render the same
 * neutral "not found" state — no existence oracle.
 */
export default function TrackPage() {
  return (
    <Providers>
      <AppShell routeId="cases">
        <TrackBody />
      </AppShell>
    </Providers>
  );
}

interface TrackedCase {
  ref: string;
  title: string;
  category: string;
  stage: string;
  status: string;
  priority: string;
  createdAt: string;
  events: Array<{ actor: string; action: string; createdAt: string }>;
}

function TrackBody() {
  const params = useParams<{ reference: string }>();
  const reference = params.reference ?? "";
  const [state, setState] = useState<
    | { kind: "loading" }
    | { kind: "found"; case: TrackedCase }
    | { kind: "notfound" }
    | { kind: "error" }
  >({ kind: "loading" });

  useEffect(() => {
    let active = true;
    void fetch("/api/cases?limit=100", { credentials: "same-origin", cache: "no-store" })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401) {
          setState({ kind: "notfound" });
          return;
        }
        if (!res.ok) {
          setState({ kind: "error" });
          return;
        }
        const payload = (await res.json()) as { cases?: TrackedCase[] };
        const found = (payload.cases ?? []).find((c) => c.ref === reference);
        setState(found ? { kind: "found", case: found } : { kind: "notfound" });
      })
      .catch(() => {
        if (active) setState({ kind: "error" });
      });
    return () => {
      active = false;
    };
  }, [reference]);

  if (state.kind === "loading") {
    return <p className="tvy-body-s text-ink-3">Looking up reference {reference}…</p>;
  }
  if (state.kind === "notfound") {
    return (
      <div className="mx-auto max-w-[640px] pt-6">
        <ErrorState
          code="DATA_VALIDATION_FAILED"
          diagnosticRef={`track:${reference}`}
          onRetry={() => window.location.reload()}
        />
        <p className="tvy-body-s mt-4 text-center text-ink-3">
          No case with this reference is visible to your account. Check the reference on your confirmation, or sign in with the account that filed it.
        </p>
      </div>
    );
  }
  if (state.kind === "error") {
    return (
      <div className="mx-auto max-w-[640px] pt-6">
        <ErrorState code="CONNECTION_UNAVAILABLE" onRetry={() => window.location.reload()} />
      </div>
    );
  }

  const c = state.case;
  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-4 pt-2">
      <TvCard elevation="medium" padding="p-6">
        <p className="tvy-micro text-ink-3">CASE {c.ref}</p>
        <h2 className="tvy-h3 mt-1 text-ink">{c.title}</h2>
        <p className="tvy-body-s mt-2 text-ink-2">
          {c.category} · Priority {c.priority} · Status <strong>{c.status}</strong> · Filed {new Date(c.createdAt).toLocaleDateString()}
        </p>
      </TvCard>
      <TvCard elevation="flat" padding="p-6">
        <h3 className="tvy-h4 text-ink">What has happened so far</h3>
        <ol className="mt-3 flex flex-col gap-2">
          {c.events.map((e, i) => (
            <li key={i} className="tvy-body-s text-ink-2">
              <span className="tvy-mono-s text-ink-3">{e.actor}</span> — {e.action}{" "}
              <span className="text-ink-3">({new Date(e.createdAt).toLocaleString()})</span>
            </li>
          ))}
          {c.events.length === 0 && <li className="tvy-body-s text-ink-3">No timeline events recorded yet.</li>}
        </ol>
      </TvCard>
    </div>
  );
}
