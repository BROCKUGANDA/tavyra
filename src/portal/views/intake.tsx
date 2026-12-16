"use client";
/**
 * TAVYRA — Signal intake console.
 *
 * The governed front door of the relay: channel-typed submissions enter one
 * pipeline with normalization, integrity checks and duplicate resistance
 * before anything is believed. Submissions are filed through POST /api/cases
 * into the platform's real backing store — each signal becomes a persistent
 * case owned by the signed-in member, with a permanent reference and an
 * append-only pipeline event trail (SERA → ORIN → VERA).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  TvBadge, TvButton, TvCard, TvField, TvInput, TvSelect, TvSwitch, TvTextarea, EmptyState, cx,
} from "@tavyra/components/primitives";
import { TavyraIcon } from "@tavyra/icons";
import { RelayGlyph } from "@tavyra/glyphs";
import { useToast } from "@tavyra/components/overlays";
import { useHaptics } from "@tavyra/haptics";
import { useTavyraPrefs } from "@tavyra/theme";
import { DEMO_INTAKE_CATEGORIES, DEMO_INTAKE_CHANNELS } from "@/lib/demo-data";
import { fileCase, listMemberCases, type RegistryCase } from "@/lib/cases-store";
import { markStep } from "@/lib/tour-progress";
import { useSession } from "@/lib/rbac";
import { ViewFrame } from "@tavyra/layouts/ViewFrame";

const SERA_STAGES = [
  { label: "Received", tool: "intake.receive" },
  { label: "Privacy checked", tool: "privacy.redact" },
  { label: "Classified", tool: "incident.classify" },
  { label: "Duplicate checked", tool: "duplicate.search" },
];

/** The five-stage pipeline a submission walks before it can be believed. */
function PipelineMini({ stage }: { stage: string }) {
  const reached = stage === "queued" ? 4 : stage === "normalized" ? 2 : stage === "classified" ? 3 : 4;
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-1.5" aria-label="Intake pipeline progress">
      {SERA_STAGES.map((s, i) => (
        <li key={s.tool} className="flex items-center gap-2">
          <span
            className={cx(
              "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium",
              i < reached
                ? "border-[color-mix(in_srgb,var(--tvy-color-status-success)_40%,transparent)] text-ink"
                : "border-dashed border-line-subtle text-ink-3"
            )}
          >
            <TavyraIcon name={i < reached ? "sys-dot-ok" : "sys-dot-info"} size={11} />
            {s.label}
          </span>
          {i < SERA_STAGES.length - 1 && (
            <svg viewBox="0 0 12 8" width="12" height="8" aria-hidden className="text-ink-3">
              <path d="M1 4h9M7 1.5 10 4 7 6.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </li>
      ))}
    </ol>
  );
}

function CaseCard({ c, index, motionEnabled }: { c: RegistryCase; index: number; motionEnabled: boolean }) {
  const time = new Date(c.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const latestEvent = c.events[0];

  return (
    <motion.div
      layout
      initial={motionEnabled ? { opacity: 0, y: 8 } : undefined}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: motionEnabled ? 0.24 : 0, delay: Math.min(index * 0.05, 0.15) }}
    >
      <TvCard elevation="low" padding="p-5" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="tvy-mono-s text-ink-3">{c.ref} · {time} · via {c.channel}</p>
            <p className="tvy-h4 mt-1 text-ink">{c.title}</p>
          </div>
          <TvBadge tone="pending" dot>{c.status.toLowerCase()}</TvBadge>
        </div>
        <p className="tvy-body-s text-ink-2">
          {c.category} · {c.location}
        </p>
        <PipelineMini stage={c.stage} />
        <div className="flex flex-wrap items-center gap-2">
          {c.privacyProtected && <TvBadge tone="accent" icon="sec-shield">privacy protected</TvBadge>}
          <TvBadge tone="neutral" icon="evidence-fingerprint">SHA-256 recorded</TvBadge>
          <TvBadge tone={c.priority === "critical" ? "danger" : c.priority === "elevated" ? "warning" : "neutral"}>risk {c.riskScore}/100</TvBadge>
          <TvBadge tone="success" icon="sys-dot-ok">duplicate check complete</TvBadge>
        </div>
        {latestEvent && (
          <div className="flex items-center gap-2.5 border-t border-line-subtle pt-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line text-accent-text">
              <RelayGlyph glyph="sera" size={14} />
            </span>
            <p className="tvy-micro text-ink-3">
              Latest relay event — {latestEvent.actor}: {latestEvent.action.toLowerCase()}. Follow this case in the{" "}
              <span className="text-accent-text">case directory</span>.
            </p>
          </div>
        )}
      </TvCard>
    </motion.div>
  );
}

export function IntakeView() {
  const { push } = useToast();
  const { haptic } = useHaptics();
  const { motionEnabled } = useTavyraPrefs();
  const { user } = useSession();

  const [channel, setChannel] = useState<string>(DEMO_INTAKE_CHANNELS[0].id);
  const [category, setCategory] = useState<string>(DEMO_INTAKE_CATEGORIES[0]);
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [privacy, setPrivacy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cases, setCases] = useState<RegistryCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [filing, setFiling] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const idempotencyKeyRef = useRef("");

  const refresh = useCallback(async () => {
    if (!user) {
      setCases([]);
      setLoading(false);
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setLoadError(null);
    try {
      const rows = await listMemberCases(controller.signal);
      setCases(rows);
    } catch (e) {
      if ((e as Error).name !== "AbortError") {
        setLoadError(e instanceof Error ? e.message : "The case registry is unavailable.");
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void refresh();
    return () => abortRef.current?.abort();
  }, [refresh]);


  const submit = async () => {
    if (filing) return;
    if (title.trim().length < 6 || title.trim().length > 120) {
      setError("Give the signal a title between 6 and 120 characters.");
      return;
    }
    if (description.length > 4000) {
      setError("Keep the report under 4,000 characters.");
      return;
    }
    if (!user) {
      setError("Your session has expired — sign in again to file a signal.");
      return;
    }
    setError(null);
    setFiling(true);
    try {
      const idempotencyKey = idempotencyKeyRef.current ||= globalThis.crypto.randomUUID();
      const created = await fileCase({
        title: title.trim(),
        category,
        location: location.trim(),
        channel: DEMO_INTAKE_CHANNELS.find((c) => c.id === channel)?.name ?? channel,
        description: description.trim(),
        privacyProtected: privacy,
      }, idempotencyKey);
      idempotencyKeyRef.current = "";
      haptic("criticalConfirmation");
      setCases((prev) => [created, ...prev]);
      setTitle("");
      setDescription("");
      setLocation("");
      markStep(user.id, "intake");
      markStep(user.id, "case-filed");
      push({
        title: `Case ${created.ref} filed`,
        body: `The agent normalized and privacy-checked the report, assigned ${created.priority} priority (${created.riskScore}/100), checked for duplicates and queued human evidence review.`,
        tone: "success",
      });
    } catch (e) {
      const message = e instanceof Error ? e.message : "The relay could not file this case — try again shortly.";
      setError(message);
      push({ title: "Submission not filed", body: message, tone: "danger" });
    } finally {
      setFiling(false);
    }
  };

  return (
    <ViewFrame>
      <header className="flex flex-col gap-1.5">
        <p className="tvy-micro text-ink-3">SIGNALS · GOVERNED FRONT DOOR</p>
        <h1 className="tvy-h2 text-ink">Signal intake</h1>
        <p className="tvy-body-s max-w-[72ch] text-ink-2">
          Submit a community report and follow the agent&apos;s persisted normalization, privacy, classification and duplicate-check record.
        </p>
      </header>
      {/* Honesty contract */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--tvy-radius-md)] border border-info-line bg-info-bg px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <TvBadge tone="info" dot>persisted intake</TvBadge>
          <p className="text-[12.5px] text-ink">
            Submissions file into the platform case registry under your member account — cases persist across sessions with permanent references.
          </p>
        </div>
        <TvBadge tone="neutral" className="hidden md:inline-flex" icon="evidence-scan">pipeline: SERA → ORIN → VERA</TvBadge>
      </div>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Submission console */}
        <TvCard elevation="medium" padding="p-6" className="flex flex-col gap-5 xl:col-span-2">
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="tvy-mono-s text-ink-3">reference · assigned by the server on submission</p>
              <h2 className="tvy-h3">Report a signal</h2>
              <p className="tvy-body-s mt-1 max-w-[64ch] text-ink-2">
                The agent normalizes the report, redacts personal contact details when privacy protection is on,
                classifies urgency and checks the latest 100 records for duplicates before queuing human review.
              </p>
            </div>
            <TvBadge tone="info" icon="sec-shield">governed intake</TvBadge>
          </header>

          <form className="flex flex-col gap-5" onSubmit={(event) => { event.preventDefault(); void submit(); }} aria-busy={filing}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <TvField label="Channel" htmlFor="tvy-intake-channel" hint="How this signal entered the relay">
                <TvSelect id="tvy-intake-channel" name="channel" value={channel} onChange={(e) => setChannel(e.target.value)}>
                  {DEMO_INTAKE_CHANNELS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </TvSelect>
              </TvField>
              <TvField label="Category" htmlFor="tvy-intake-category">
                <TvSelect id="tvy-intake-category" name="category" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {DEMO_INTAKE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </TvSelect>
              </TvField>
              <TvField label="Title" htmlFor="tvy-intake-title" hint="6–120 characters · the triage line reviewers read first">
                <TvInput
                  id="tvy-intake-title"
                  name="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Flooded access road after overnight storm"
                  maxLength={120}
                  required
                  aria-describedby="tvy-intake-title-count"
                />
                <span id="tvy-intake-title-count" className="tvy-micro text-ink-3">{title.length}/120</span>
              </TvField>
              <TvField label="Location" htmlFor="tvy-intake-location" hint="District or landmark — never an exact personal address">
                <TvInput id="tvy-intake-location" name="location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Kampala · Nakawa Division" maxLength={160} autoComplete="off" />
              </TvField>
            </div>

            <TvField label="What is happening?" htmlFor="tvy-intake-desc" hint={`Plain language · ${description.length}/4000 characters`}>
              <TvTextarea id="tvy-intake-desc" name="description" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the signal without names, phone numbers, email addresses or exact home addresses." maxLength={4000} />
            </TvField>

            {error && <p role="alert" className="rounded-[var(--tvy-radius-md)] border border-crit-line bg-crit-bg px-4 py-3 text-[12.5px] font-medium text-crit">{error}</p>}

            <div className="flex flex-wrap items-center justify-between gap-4">
              <label className="flex items-center gap-2.5 text-[13px] text-ink-2">
                <TvSwitch checked={privacy} onCheckedChange={setPrivacy} label="Protect reporter identity" />
                Protect reporter identity in public records
              </label>
              <TvButton type="submit" variant="primary" iconEnd="nav-route" loading={filing} disabled={filing}>
                {filing ? "Filing through the relay…" : "Submit through the relay"}
              </TvButton>
            </div>
          </form>
        </TvCard>

        {/* Channel catalog */}
        <TvCard elevation="low" className="flex flex-col gap-3">
          <h3 className="tvy-h4">Channel catalog</h3>
          <p className="tvy-body-s text-ink-2">
            This prototype accepts text reports only. The channel records how the text reached the form;
            voice transcription, file attachments and direct partner APIs are not connected.
          </p>
          <ul className="flex flex-col gap-2">
            {DEMO_INTAKE_CHANNELS.map((c) => (
              <li key={c.id} className={cx(
                "flex items-center gap-3 rounded-[var(--tvy-radius-md)] border px-3 py-2.5",
                channel === c.id ? "border-[color-mix(in_srgb,var(--tvy-color-brand-accent)_45%,transparent)] bg-accent-subtle" : "border-line-subtle bg-[var(--tvy-color-surface-workspace)]"
              )}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--tvy-radius-md)] border border-line bg-panel text-accent-text">
                  <TavyraIcon name={c.icon} size={17} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium text-ink">{c.name}</span>
                  <span className="tvy-micro block truncate text-ink-3">{c.note}</span>
                </span>
              </li>
            ))}
          </ul>
        </TvCard>
      </section>

      {/* Persisted case registry */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="tvy-h3">Your case registry</h3>
          <div className="flex items-center gap-2">
            {loadError && <TvBadge tone="danger" dot>registry offline</TvBadge>}
            <TvBadge tone={cases.length ? "pending" : "neutral"} dot={cases.length > 0}>
              {cases.length ? `${cases.length} case${cases.length === 1 ? "" : "s"} on file` : "no cases on file yet"}
            </TvBadge>
            <TvButton variant="ghost" size="sm" icon="int-sync" onClick={() => void refresh()} disabled={loading}>
              {loading ? "Syncing…" : "Refresh"}
            </TvButton>
          </div>
        </div>
        {loadError && (
          <div role="alert" className="rounded-[var(--tvy-radius-md)] border border-crit-line bg-crit-bg px-4 py-3">
            <p className="text-[12.5px] text-ink">{loadError}</p>
          </div>
        )}
        {loading && cases.length === 0 && !loadError ? (
          <EmptyState
            icon="int-sync"
            title="Reading the registry…"
            body="Loading the cases filed under your account from the platform store."
          />
        ) : cases.length === 0 && !loadError ? (
          <EmptyState
            icon="note-inbox"
            title="No cases filed yet"
            body="Your first submitted signal completes normalization, privacy checks, classification and duplicate detection, then enters human evidence review with a permanent reference."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {cases.map((c, i) => <CaseCard key={c.id} c={c} index={i} motionEnabled={motionEnabled} />)}
          </div>
        )}
      </section>
    </ViewFrame>
  );
}
