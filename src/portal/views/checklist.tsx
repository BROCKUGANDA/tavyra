"use client";
/**
 * TAVYRA — guided checklist surface.
 *
 * A live, honest progress tracker: for Explorers it walks the one-click demo
 * funnel and converges on creating a free account; for Contributors it drives
 * first-value activation (submit a signal, see the case in the registry).
 * Every step states what it does and completes only when actually done.
 */
import { TvBadge, TvButton, TvCard, TvProgress, cx } from "@tavyra/components/primitives";
import { TavyraIcon } from "@tavyra/icons";
import { RelayGlyph } from "@tavyra/glyphs";
import { useHaptics } from "@tavyra/haptics";
import { useChecklist, type ChecklistState } from "@/lib/tour-progress";
import { useSession } from "@/lib/rbac";

function ChecklistRows({ state, onNavigate, compact }: {
  state: ChecklistState;
  onNavigate: (id: string) => void;
  compact?: boolean;
}) {
  const { haptic } = useHaptics();
  return (
    <ol className="flex flex-col gap-2" aria-label="Guided checklist">
      {state.steps.map((s, i) => (
        <li
          key={s.id}
          className={cx(
            "flex flex-col gap-2 rounded-[var(--tvy-radius-md)] border px-3.5 py-3 sm:flex-row sm:items-center sm:gap-3",
            s.done
              ? "border-[color-mix(in_srgb,var(--tvy-color-status-success)_35%,transparent)] bg-[color-mix(in_srgb,var(--tvy-color-status-success)_7%,transparent)]"
              : "border-line-subtle bg-[var(--tvy-color-surface-workspace)]"
          )}
        >
          <span
            className={cx(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border",
              s.done ? "border-[color-mix(in_srgb,var(--tvy-color-status-success)_45%,transparent)] text-success" : "border-line text-ink-3"
            )}
            aria-hidden
          >
            {s.done ? <TavyraIcon name="sys-dot-ok" size={16} /> : <TavyraIcon name={s.icon} size={16} />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
              <span className="tvy-mono-s text-ink-3">{String(i + 1).padStart(2, "0")}</span>
              {s.label}
            </p>
            {!compact && <p className="tvy-body-s mt-0.5 leading-[1.5] text-ink-2">{s.body}</p>}
          </div>
          <div className="shrink-0">
            {s.done ? (
              <TvBadge tone="success" icon="sys-dot-ok">done</TvBadge>
            ) : s.route ? (
              <TvButton
                variant="secondary"
                size="sm"
                iconEnd="nav-route"
                onClick={() => { haptic("selection"); onNavigate(s.route!); }}
              >
                {s.action}
              </TvButton>
            ) : (
              <TvBadge tone="pending" dot>pending</TvBadge>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

/**
 * The Explorer funnel checklist — progress persists per account on this
 * device, so leaving and resuming the tour keeps every earned check.
 */
export function TourChecklist({ onNavigate, compact }: { onNavigate: (id: string) => void; compact?: boolean }) {
  const { user, session } = useSession();
  const state = useChecklist(user?.id, session?.tier);

  return (
    <TvCard elevation="medium" padding={compact ? "p-5" : "p-6"} className="tvy-mat-atmos flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-panel text-accent-text">
            <RelayGlyph glyph="relay-core" size={18} />
          </span>
          <div>
            <h3 className="tvy-h4">Your guided tour</h3>
            <p className="tvy-body-s text-ink-2">
              {state.complete
                ? "Tour complete — your free account now unlocks everything you previewed."
                : `${state.total - state.doneCount} step${state.total - state.doneCount === 1 ? "" : "s"} left — finish the tour to unlock the full platform.`}
            </p>
          </div>
        </div>
        <TvBadge tone={state.complete ? "success" : "pending"} dot>
          {state.doneCount} of {state.total} complete
        </TvBadge>
      </div>
      <TvProgress value={state.percent} label="Tour progress" />
      <ChecklistRows state={state} onNavigate={onNavigate} compact={compact} />
    </TvCard>
  );
}

/**
 * The Contributor onboarding checklist — same contract, member catalog:
 * personalize, submit the first signal, see it become a persistent case.
 */
export function MemberChecklist({ onNavigate, compact }: { onNavigate: (id: string) => void; compact?: boolean }) {
  const { user, session } = useSession();
  const state = useChecklist(user?.id, session?.tier);

  if (state.complete) {
    return (
      <TvCard elevation="low" padding={compact ? "p-4" : "p-5"} className="flex flex-wrap items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[color-mix(in_srgb,var(--tvy-color-status-success)_45%,transparent)] text-success">
          <TavyraIcon name="sys-dot-ok" size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-semibold text-ink">You are fully onboarded</p>
          <p className="tvy-body-s text-ink-2">Your signals persist in the case registry under your account — keep filing and following.</p>
        </div>
        <TvBadge tone="success" icon="sys-dot-ok">activation complete</TvBadge>
      </TvCard>
    );
  }

  return (
    <TvCard elevation="medium" padding={compact ? "p-5" : "p-6"} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-panel text-accent-text">
            <RelayGlyph glyph="community-node" size={18} />
          </span>
          <div>
            <h3 className="tvy-h4">Get started with your account</h3>
            <p className="tvy-body-s text-ink-2">Five minutes to your first verified signal — each step unlocks part of the relay.</p>
          </div>
        </div>
        <TvBadge tone="pending" dot>{state.doneCount} of {state.total} complete</TvBadge>
      </div>
      <TvProgress value={state.percent} label="Onboarding progress" />
      <ChecklistRows state={state} onNavigate={onNavigate} compact={compact} />
    </TvCard>
  );
}
