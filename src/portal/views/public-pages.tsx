"use client";

import { useEffect, useState } from "react";
import { TvBadge, TvButton, TvCard } from "@tavyra/components/primitives";
import { TavyraIcon } from "@tavyra/icons";

interface StatusPayload {
  service: string;
  version: string;
  status: string;
  database: string;
  timestamp: string;
  features: Record<string, boolean | string>;
  uptimeMonitor: string;
  docs: string;
  privacy: string;
  security: string;
}

export function StatusView() {
  const [status, setStatus] = useState<StatusPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    fetch("/api/status", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json().catch(() => null) as StatusPayload | null;
        if (!active) return;
        if (!payload) setError("Status payload unavailable.");
        else setStatus(payload);
      })
      .catch(() => { if (active) setError("Status endpoint is unreachable."); });
    return () => { active = false; };
  }, []);

  return (
    <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-6 px-4 py-8 md:px-8">
      <header>
        <p className="tvy-micro text-ink-3">TRANSPARENCY · PUBLIC STATUS</p>
        <h1 className="tvy-h2 mt-1 text-ink">System status</h1>
        <p className="tvy-body-s mt-1 max-w-[72ch] text-ink-2">
          Live service health and enabled capabilities. This page never exposes credentials or personal data.
        </p>
      </header>
      {error && <p role="alert" className="rounded border border-crit-line bg-crit-bg px-4 py-3 text-[13px] text-ink">{error}</p>}
      {status && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <TvBadge tone={status.status === "ok" ? "success" : "danger"} dot>{status.status}</TvBadge>
            <TvBadge tone="neutral">version {status.version}</TvBadge>
            <TvBadge tone={status.database === "ok" ? "success" : "danger"}>database: {status.database}</TvBadge>
            <span className="tvy-micro text-ink-3">checked {new Date(status.timestamp).toLocaleString()}</span>
          </div>
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <TvCard elevation="low" padding="p-5" className="flex flex-col gap-3">
              <h2 className="tvy-h4 flex items-center gap-2"><TavyraIcon name="sec-shield-check" size={18} className="text-accent-text" />Capabilities</h2>
              <ul className="flex flex-col gap-2 text-[13px] text-ink-2">
                {Object.entries(status.features).map(([key, value]) => (
                  <li key={key} className="flex items-center justify-between gap-2 border-b border-line-subtle pb-2 last:border-0 last:pb-0">
                    <span>{key}</span>
                    <TvBadge tone={value === true || (value !== false && value !== "memory") ? "success" : value === "memory" ? "warning" : "neutral"}>{String(value)}</TvBadge>
                  </li>
                ))}
              </ul>
            </TvCard>
            <TvCard elevation="low" padding="p-5" className="flex flex-col gap-3">
              <h2 className="tvy-h4">Operational links</h2>
              <div className="flex flex-wrap gap-2">
                <TvButton variant="secondary" size="sm" onClick={() => window.open(status.uptimeMonitor, "_blank", "noopener,noreferrer")}>Uptime monitor JSON</TvButton>
                <TvButton variant="secondary" size="sm" onClick={() => window.open(status.docs, "_blank", "noopener,noreferrer")}>OpenAPI document</TvButton>
                <TvButton variant="ghost" size="sm" onClick={() => window.open(status.privacy, "_blank", "noopener,noreferrer")}>Privacy & retention</TvButton>
                <TvButton variant="ghost" size="sm" onClick={() => window.open(status.security, "_blank", "noopener,noreferrer")}>security.txt</TvButton>
              </div>
              <p className="tvy-body-s text-ink-2">
                Production runs on a Hetzner VPS with Postgres 17 row-level security, nightly encrypted backups to Cloudflare R2 and
                external health checks every five minutes. See the deployment runbook in the public repository.
              </p>
            </TvCard>
          </section>
        </>
      )}
      {!status && !error && <p className="tvy-body-s text-ink-3">Checking service health…</p>}
    </div>
  );
}

export function PrivacyView() {
  const sections = [
    ["What TAVYRA collects", "Community reports submitted through the intake console: title, category, location, channel, description and the submitter account identity. Privacy protection redacts email addresses, phone numbers and labelled identifiers before the report is hashed and stored."],
    ["How records are stored", "Each report becomes a persistent case with an append-only SHA-256-chained event trail. The database is Postgres 17 with row-level security; production runs on a Hetzner VPS."],
    ["Who can read a case", "The reporter sees their own cases, comments marked for participants and their own feedback. Staff roles (command, operator, analyst) can inspect the registry for triage and audit. Staff analytics returns aggregates only."],
    ["Retention", "Case records and events are retained while the registry is active; archived cases stay verifiable. Email verification tokens are single-use and expire after 30 minutes. Rate-limit buckets are short-lived. Backups: 14 days on-host and 30 days in Cloudflare R2."],
    ["Your rights", "Contributors can download their account, cases, events, comments and saved views from the account export endpoint (/api/account/export) and update notification and language preferences."],
    ["Email", "Verification and case-status emails are sent through Resend only when the reporter has a verified address and notifications enabled."],
  ];
  return (
    <div className="mx-auto flex w-full max-w-[960px] flex-col gap-6 px-4 py-8 md:px-8">
      <header>
        <p className="tvy-micro text-ink-3">PRIVACY · DATA PROTECTION</p>
        <h1 className="tvy-h2 mt-1 text-ink">Privacy & retention</h1>
        <p className="tvy-body-s mt-1 max-w-[72ch] text-ink-2">How TAVYRA minimises personal data and keeps civic records accountable.</p>
      </header>
      <div className="flex flex-col gap-4">
        {sections.map(([title, body]) => (
          <TvCard key={title} elevation="low" padding="p-5">
            <h2 className="tvy-h4 text-ink">{title}</h2>
            <p className="tvy-body-s mt-1.5 leading-[1.65] text-ink-2">{body}</p>
          </TvCard>
        ))}
      </div>
    </div>
  );
}

export function JudgeView() {
  return (
    <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-6 px-4 py-8 md:px-8">
      <header>
        <p className="tvy-micro text-ink-3">COMPETITION · JUDGE BRIEFING</p>
        <h1 className="tvy-h2 mt-1 text-ink">TAVYRA in five minutes</h1>
        <p className="tvy-body-s mt-1 max-w-[78ch] text-ink-2">
          A guided path through the live product for Create AI Agents Championship reviewers. Everything below is
          live on this deployment; synthetic demonstration data is always labelled.
        </p>
      </header>
      <TvCard elevation="medium" padding="p-5" className="flex flex-col gap-3">
        <h2 className="tvy-h4">1 · Watch the 52-second demo</h2>
        <video controls preload="metadata" poster="/og-tavyra.png" className="w-full rounded-[var(--tvy-radius-md)] border border-line-subtle">
          <source src="/media/tavyra-demo.mp4" type="video/mp4" />
          Your browser does not support embedded video. <a href="/media/tavyra-demo.mp4">Download the MP4</a>.
        </video>
      </TvCard>
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          { title: "2 · Take the one-click tour", body: "No signup, 20 minutes, read-only. Explore the Living Relay, transparency ledger and accessibility statement.", action: "Open /auth", href: "/auth" },
          { title: "3 · Read the public ledger", body: "Verified resolutions, explicit finality and honest service states derived from the registry.", action: "Open transparency", href: "/app/transparency" },
          { title: "4 · Inspect the build", body: "Public source, source-available commercial licence, 296+ unit tests, 70 E2E tests, OpenAPI document and CI.", action: "Open repository", href: "https://github.com/BROCKUGANDA/tavyra" },
        ].map((item) => (
          <TvCard key={item.title} elevation="low" padding="p-5" className="flex flex-col gap-2">
            <h2 className="tvy-h4">{item.title}</h2>
            <p className="tvy-body-s text-ink-2">{item.body}</p>
            <div className="mt-auto pt-2">
              <TvButton variant="secondary" size="sm" onClick={() => { window.open(item.href, item.href.startsWith("http") ? "_blank" : "_self", "noopener,noreferrer"); }}>{item.action}</TvButton>
            </div>
          </TvCard>
        ))}
      </section>
      <TvCard elevation="low" padding="p-5" className="flex flex-col gap-2">
        <h2 className="tvy-h4">System facts</h2>
        <ul className="grid grid-cols-1 gap-1.5 text-[13px] text-ink-2 sm:grid-cols-2">
          <li>• Live deployment: https://tavyra.aiazimara.com</li>
          <li>• Repository: github.com/BROCKUGANDA/tavyra (source-available commercial licence)</li>
          <li>• Demo video: 52 seconds, included in the submission pack and on this page</li>
          <li>• Intake: deterministic pipeline with optional LLM clarification assist</li>
          <li>• Storage: Postgres 17 + row-level security, R2 off-host backups</li>
          <li>• Monitoring: Cloudflare Worker uptime probe every five minutes</li>
        </ul>
      </TvCard>
    </div>
  );
}
