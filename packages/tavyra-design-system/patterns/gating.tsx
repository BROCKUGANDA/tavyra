"use client";
/**
 * TAVYRA — tier-gating surfaces.
 *
 * The demo tour is intentionally generous but bounded: every surface outside
 * the Explorer's grants resolves to an honest explanation plus a one-click
 * upgrade path. Nothing is ever rendered half-visible — locked means locked,
 * with the reason and the unlock action stated in plain language.
 */
import { useEffect, useState } from "react";
import { TvBadge, TvButton, TvCard } from "@tavyra/components/primitives";
import { TavyraIcon } from "@tavyra/icons";
import { RelayGlyph } from "@tavyra/glyphs";
import { useHaptics } from "@tavyra/haptics";
import { useToast } from "@tavyra/components/overlays";
import { useSession, ROLE_META, type TavyraPermission } from "@/lib/rbac";

/* ------------------------------ demo countdown ------------------------------ */

function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** Live countdown for time-boxed tour sessions. Renders statically on the server. */
export function DemoCountdown({ expiresAt, label = "Tour time remaining" }: { expiresAt: number; label?: string }) {
  const [remaining, setRemaining] = useState(() => expiresAt - Date.now());

  useEffect(() => {
    const tick = () => setRemaining(expiresAt - Date.now());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [expiresAt]);

  const expired = remaining <= 0;

  return (
    <TvBadge tone={expired ? "danger" : remaining < 5 * 60 * 1000 ? "warning" : "pending"} dot icon={expired ? "sys-pause" : undefined}>
      {expired ? "tour ended" : `${label}: ${formatRemaining(remaining)}`}
    </TvBadge>
  );
}

/* ------------------------------- upsell cards ------------------------------- */

export interface UpsellFeature {
  icon: string;
  text: string;
}

const MEMBER_FEATURES: UpsellFeature[] = [
  { icon: "evidence-scan", text: "Submit signals through the governed intake console" },
  { icon: "ops-clipboard", text: "Follow cases end to end in the case directory" },
  { icon: "agent-core", text: "Watch accountable agent execution on your reports" },
  { icon: "geo-globe", text: "Keep exploring the Living Relay with a persistent account" },
];

const INSTITUTIONAL_FEATURES: UpsellFeature[] = [
  { icon: "ops-handoff", text: "Operations workspace with approvals and handoffs" },
  { icon: "chain-merkle", text: "Proof ledger, Merkle verification and connector health" },
  { icon: "ana-trend", text: "Outcome analytics and verification quality trends" },
  { icon: "juris-district", text: "Jurisdictional governance and policy registry" },
];

/** Persistent card inviting the current tier up to the next one. */
export function UpsellCard({
  target = "member", compact = false, onCreateAccount, onExploreIdentities, onStartTour,
}: {
  target?: "member" | "institutional";
  compact?: boolean;
  onCreateAccount?: () => void;
  onExploreIdentities?: () => void;
  onStartTour?: () => void;
}) {
  const { startTour } = useSession();
  const { haptic } = useHaptics();
  const { push } = useToast();
  const [pending, setPending] = useState(false);
  const features = target === "member" ? MEMBER_FEATURES : INSTITUTIONAL_FEATURES;
  const isTour = target === "member";

  const startDemo = async () => {
    setPending(true);
    try {
      await (onStartTour ?? startTour)();
    } catch (error) {
      push({ title: "Demo unavailable", body: error instanceof Error ? error.message : "Try again shortly.", tone: "danger" });
    } finally {
      setPending(false);
    }
  };

  return (
    <TvCard
      elevation="medium"
      padding={compact ? "p-4" : "p-6"}
      className="tvy-mat-atmos flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-panel text-accent-text">
          <RelayGlyph glyph={isTour ? "community-node" : "human-gate"} size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="tvy-label text-ink">{isTour ? "Unlock more of the platform" : "Institutional depth"}</p>
          <p className="tvy-body-s mt-0.5 text-ink-2">
            {isTour
              ? "Create a free Contributor account — the tour shows the shape; an account lets you take part."
              : "Operations, approvals, proofs and analytics are reserved for institutional roles."}
          </p>
        </div>
        <TvBadge tone={isTour ? "success" : "info"} icon={isTour ? "sec-shield" : "sec-lock"}>
          {isTour ? "free" : "restricted"}
        </TvBadge>
      </div>

      <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {features.map((f) => (
          <li key={f.text} className="flex items-start gap-2 rounded-[var(--tvy-radius-md)] border border-line-subtle bg-[var(--tvy-color-surface-workspace)] px-3 py-2">
            <TavyraIcon name={f.icon} size={15} className="mt-0.5 shrink-0 text-accent-text" />
            <span className="text-[12.5px] leading-[1.5] text-ink-2">{f.text}</span>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-2.5">
        {isTour ? (
          <TvButton variant="primary" icon="sec-shield" onClick={() => { haptic("selection"); (onCreateAccount ?? (() => undefined))(); }}>
            Create free account
          </TvButton>
        ) : (
          <TvButton variant="secondary" icon="sec-shield" onClick={() => { haptic("selection"); (onExploreIdentities ?? (() => undefined))(); }}>
            Explore with a demo identity
          </TvButton>
        )}
        {!isTour && (
          <TvButton variant="ghost" icon="a11y-focus" onClick={() => void startDemo()} loading={pending} disabled={pending}>
            Start the one-click tour instead
          </TvButton>
        )}
        {isTour && (
          <p className="tvy-micro text-ink-3">No password is collected — the account resume secret stays in this browser.</p>
        )}
      </div>
    </TvCard>
  );
}

/* ------------------------------ locked surface ------------------------------ */

/**
 * Full-page explanation for a route outside the current tier's grants.
 * Institutional roles get a permission-first explanation; tour sessions get
 * the upgrade path front and centre.
 */
export function LockedSurface({
  permission, surface, onNavigateHome, onSignup, onSignin,
}: {
  permission: TavyraPermission;
  surface?: string;
  onNavigateHome: () => void;
  onSignup: () => void;
  onSignin: () => void;
}) {
  const { user, startTour, session } = useSession();
  const isTour = session?.tier === "tour";

  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-6 pt-6">
      <TvCard elevation="medium" padding="p-6" className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-[var(--tvy-radius-lg)] border border-line bg-[var(--tvy-color-surface-workspace)] text-ink-2">
            <TavyraIcon name="sec-lock" size={20} />
          </span>
          <div>
            <h2 className="tvy-h3 text-ink">{surface ? `${surface} is outside your current access` : "This surface is outside your current access"}</h2>
            <p className="tvy-body-s mt-1 text-ink-2">
              {user
                ? `Your ${ROLE_META[user.role].name} role does not include “${permission}”. Surfaces outside your grants are explained — never revealed.`
                : "Sign in to open protected platform surfaces. The gate explains every restriction instead of hiding it."}
            </p>
          </div>
        </div>
        <TvBadge tone="neutral" icon="sec-shield">required grant · {permission}</TvBadge>
      </TvCard>

      <UpsellCard
        target={isTour ? "member" : "institutional"}
        onCreateAccount={onSignup}
        onExploreIdentities={onSignin}
        onStartTour={user ? undefined : startTour}
      />

      <div>
        <TvButton variant="secondary" icon="nav-route" onClick={onNavigateHome}>
          Back to your overview
        </TvButton>
      </div>
    </div>
  );
}
