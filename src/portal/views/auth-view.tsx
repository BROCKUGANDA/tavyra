"use client";
/**
 * TAVYRA — authentication surface (demonstration identity provider).
 *
 * Three ways in, one permission model:
 *  1. One-click Explorer tour — instant, 20 minutes, read-only, no signup.
 *  2. Self-serve Contributor signup — free account that unlocks intake,
 *     the case directory and persistent sessions.
 *  3. Institutional directory — clearly-labelled synthetic identities for
 *     operator, analyst, observer and commandant roles.
 *
 * No passwords are collected. Contributor accounts are device-bound: the
 * server stores the account and a hash of a random resume secret; the secret
 * is kept in an HttpOnly cookie and never exposed to JavaScript.
 */
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  DEMO_ACCOUNTS, listAccounts, ROLE_META, ROLE_PERMISSIONS, PERMISSION_LABELS, useSession, type TavyraAccount,
} from "@/lib/rbac";
import { TvBadge, TvButton, TvCard, TvField, TvInput, TvSegmented, cx } from "@tavyra/components/primitives";
import { EmblemMark, Wordmark } from "@tavyra/components/navigation";
import { RelayGlyph } from "@tavyra/glyphs";
import { TavyraIcon } from "@tavyra/icons";
import { useTavyraPrefs } from "@tavyra/theme";
import { useHaptics } from "@tavyra/haptics";

const REVEAL = (motionOn: boolean) => ({
  initial: motionOn ? { opacity: 0, y: 10 } : { opacity: 1, y: 0 },
  animate: { opacity: 1, y: 0 },
  transition: motionOn ? { duration: 0.3, ease: [0, 0, 0.2, 1] as const } : { duration: 0 },
});

export function AuthView({
  reason, returnTo, initialMode = "signin", onNavigate,
}: {
  /** Human explanation of why authentication is being requested. */
  reason?: string;
  /** Route to open after a successful sign-in (defaults to the role dashboard). */
  returnTo?: string;
  /** Which tab the surface opens on — signup deep-links land here. */
  initialMode?: "signin" | "signup";
  onNavigate: (id: string) => void;
}) {
  const { signIn, signUp, startTour, session, requestEmailLink } = useSession();
  const { motionEnabled } = useTavyraPrefs();
  const { haptic } = useHaptics();

  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [accounts, setAccounts] = useState<TavyraAccount[]>(DEMO_ACCOUNTS);
  const [selected, setSelected] = useState<TavyraAccount | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [accessCode, setAccessCode] = useState("");
  const errorRef = useRef<HTMLParagraphElement | null>(null);

  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [recoveryPending, setRecoveryPending] = useState(false);
  const [recoveryMessage, setRecoveryMessage] = useState<string | null>(null);

  useEffect(() => setAccounts(listAccounts()), []);
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  // Signed-in institutional sessions — the shell redirects; nothing to render here.
  // Explorer (tour) sessions stay: creating an account is the intended upgrade.
  if (session && session.tier !== "tour") {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <TvCard elevation="medium" padding="p-6" className="flex items-center gap-3">
          <TavyraIcon name="sys-dot-ok" size={16} className="text-success" />
          <p className="text-[13px] text-ink-2">Session active — opening your workspace…</p>
        </TvCard>
      </div>
    );
  }

  const begin = async () => {
    if (!selected) {
      setError("Select an identity to continue.");
      return;
    }
    setError(null);
    setPending(true);
    try {
      haptic("selection");
      await signIn(selected.id, accessCode.trim() || undefined);
      onNavigate(returnTo ?? "dashboard");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start the session.");
    } finally {
      setPending(false);
    }
  };

  // Uncontrolled signup form (Phase 8): values are read from FormData at
  // submit time, so typing before hydration completes is never lost and
  // the button is never disabled-confusing. Native `required`/type=email
  // plus server Zod validation remain the correctness gates.
  const create = async (formData: FormData) => {
    setError(null);
    setPending(true);
    try {
      haptic("criticalConfirmation");
      await signUp({
        name: String(formData.get("name") ?? ""),
        email: String(formData.get("email") ?? ""),
        org: String(formData.get("organization") ?? ""),
      });
      onNavigate(returnTo ?? "dashboard");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create the account.");
    } finally {
      setPending(false);
    }
  };

  const tour = async () => {
    setError(null);
    setPending(true);
    try {
      haptic("selection");
      await startTour();
      onNavigate(returnTo ?? "dashboard");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start the demo tour.");
    } finally {
      setPending(false);
    }
  };

  const recover = async () => {
    setRecoveryPending(true);
    setRecoveryMessage(null);
    try {
      await requestEmailLink("recover", recoveryEmail.trim());
      setRecoveryMessage("If that account exists, a secure 30-minute sign-in link is on its way.");
    } catch (error) {
      setRecoveryMessage(error instanceof Error ? error.message : "Could not send the sign-in link.");
    } finally {
      setRecoveryPending(false);
    }
  };

  return (
    <div className="mx-auto grid w-full max-w-[1080px] grid-cols-1 gap-8 px-4 py-10 md:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:py-16">
      {/* Brand panel */}
      <motion.div {...REVEAL(motionEnabled)} className="flex flex-col justify-between gap-8">
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-3">
            <EmblemMark size={40} />
            <Wordmark className="text-[18px]" />
          </div>
          <h1 className="tvy-display-l text-balance text-ink">
            See the relay work — then take part.
          </h1>
          <p className="tvy-body-m tvy-measure text-ink-2">
            Start the one-click tour to watch signals become verified resolutions. Create a free account to
            submit your own signals and follow cases. Institutional roles come with the full operational depth.
          </p>
          {reason && (
            <div role="status" className="flex items-center gap-2.5 rounded-[var(--tvy-radius-md)] border border-info-line bg-info-bg px-4 py-2.5">
              <TavyraIcon name="sec-lock" size={15} className="shrink-0 text-info" />
              <p className="text-[12.5px] text-ink">{reason}</p>
            </div>
          )}
        </div>

        {/* One-click demo — the primary path */}
        <TvCard elevation="high" padding="p-5" className="tvy-mat-atmos flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <TvBadge tone="accent" dot>one click · no signup</TvBadge>
            <TvBadge tone="neutral">20 minutes · read-only</TvBadge>
          </div>
          <div>
            <p className="tvy-h3 text-ink">Explore the live platform</p>
            <p className="tvy-body-s mt-1.5 text-ink-2">
              An Explorer session opens instantly: the guided tour overview, the Living Relay 3D engine and the
              public transparency ledger. Six further surfaces stay behind signup — the gate explains each one.
            </p>
          </div>
          <TvButton variant="primary" size="lg" iconEnd="nav-route" onClick={() => void tour()} loading={pending} disabled={pending}>
            {pending ? "Starting the demo…" : "Start the one-click demo tour"}
          </TvButton>
          {error && mode === "signin" && !selected && (
            <p ref={errorRef} tabIndex={-1} role="alert" className="text-[12.5px] font-medium text-crit">{error}</p>
          )}
          <div className="flex flex-wrap gap-1.5">
            {["Tour overview", "Living Relay 3D", "Public transparency"].map((t) => (
              <TvBadge key={t} tone="success" icon="sys-dot-ok">{t}</TvBadge>
            ))}
            {["Intake console", "Case directory", "Operations"].map((t) => (
              <TvBadge key={t} tone="neutral" icon="sec-lock">{t}</TvBadge>
            ))}
          </div>
        </TvCard>
      </motion.div>

      {/* Auth card */}
      <motion.div {...REVEAL(motionEnabled)} className="flex flex-col gap-4">
        <TvCard elevation="high" padding="p-6" className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="tvy-label text-ink-2">Accounts</p>
              <p className="tvy-body-s mt-0.5 text-ink-3">
                Demonstration identity provider — synthetic directory, clearly labelled. No credentials collected.
              </p>
            </div>
            <TvBadge tone="pending" dot>demo provider</TvBadge>
          </div>

          <TvSegmented
            label="Account action"
            options={[
              { value: "signin", label: "Sign in" },
              { value: "signup", label: "Create account" },
            ]}
            value={mode}
            onChange={(v) => { setMode(v as "signin" | "signup"); setError(null); haptic("selection"); }}
          />

          {mode === "signup" ? (
            <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); void create(new FormData(event.currentTarget)); }}>
              <div className="flex flex-col gap-1">
                <p className="tvy-h4 text-ink">Create your free Contributor account</p>
                <p className="tvy-body-s text-ink-2">
                  Creates your private case registry and sends a 30-minute verification link. Confirm your email
                  to activate signal submission; an HttpOnly resume cookie stays in this browser.
                </p>
              </div>

              <TvField label="Display name" htmlFor="tvy-su-name">
                <TvInput id="tvy-su-name" name="name" placeholder="e.g. Juma Nakato" autoComplete="name" maxLength={80} required />
              </TvField>
              <TvField label="Email" htmlFor="tvy-su-email" hint="A verification link is sent immediately">
                <TvInput id="tvy-su-email" name="email" type="email" placeholder="you@example.org" autoComplete="email" spellCheck={false} maxLength={160} required />
              </TvField>
              <TvField label="Organization (optional)" htmlFor="tvy-su-org">
                <TvInput id="tvy-su-org" name="organization" placeholder="Community group, ward office, employer…" autoComplete="organization" maxLength={120} />
              </TvField>

              {error && (
                <p ref={errorRef} tabIndex={-1} role="alert" className="text-[12.5px] font-medium text-crit">{error}</p>
              )}

              <TvButton type="submit" variant="primary" size="lg" iconEnd="nav-route" loading={pending} disabled={pending}>
                {pending ? "Creating your account…" : "Create account & open the workspace"}
              </TvButton>

              <div className="rounded-[var(--tvy-radius-md)] border border-line-subtle bg-[var(--tvy-color-surface-workspace)] p-3.5">
                <p className="tvy-micro text-ink-3">CONTRIBUTOR GRANTS</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {ROLE_PERMISSIONS.member.map((p) => <TvBadge key={p} tone="info">{PERMISSION_LABELS[p]}</TvBadge>)}
                </div>
                <p className="tvy-body-s mt-2 text-ink-2">{ROLE_META.member.summary}</p>
              </div>

              <p className="tvy-micro text-ink-3">
                No password is collected. Keep this browser profile to resume the account; clearing site data removes
                the local resume secret.
              </p>
            </form>
          ) : (
            /* ---------------------- Institutional directory ---------------------- */
            <div className="flex flex-col gap-4">
              <div role="radiogroup" aria-label="Demonstration identities" className="flex flex-col gap-2.5">
                {accounts.map((a) => {
                  const meta = ROLE_META[a.role];
                  const active = selected?.id === a.id;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={pending}
                      onClick={() => { setSelected(a); setError(null); haptic("selection"); }}
                      onKeyDown={(event) => {
                        if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
                        event.preventDefault();
                        const current = accounts.indexOf(a);
                        const delta = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1;
                        const next = event.key === "Home" ? 0 : event.key === "End" ? accounts.length - 1 : (current + delta + accounts.length) % accounts.length;
                        const nextAccount = accounts[next];
                        if (!nextAccount) return;
                        setSelected(nextAccount);
                        setError(null);
                        const buttons = Array.from(event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]') ?? []);
                        buttons[next]?.focus();
                      }}
                      className={cx(
                        "tvy-focus-ring flex w-full items-center gap-3.5 rounded-[var(--tvy-radius-lg)] border p-3.5 text-left transition-all",
                        active
                          ? "border-[color-mix(in_srgb,var(--tvy-color-brand-accent)_55%,transparent)] bg-accent-subtle shadow-[var(--tvy-shadow-low)]"
                          : "border-line-subtle bg-[var(--tvy-color-surface-workspace)] hover:border-line"
                      )}
                    >
                      <span
                        className={cx(
                          "flex h-11 w-11 shrink-0 items-center justify-center rounded-full border",
                          active ? "border-[color-mix(in_srgb,var(--tvy-color-brand-accent)_45%,transparent)] text-accent-text" : "border-line text-ink-3"
                        )}
                      >
                        <RelayGlyph glyph={a.glyph} size={24} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-[14px] font-semibold text-ink">{a.name}</span>
                          <TvBadge tone={a.role === "admin" ? "accent" : a.registered ? "success" : "neutral"}>{meta.name.toLowerCase()}</TvBadge>
                        </span>
                        <span className="tvy-body-s mt-0.5 block truncate text-ink-3">{a.title} · {a.org}</span>
                        <span className="tvy-micro mt-0.5 block truncate text-ink-3">{a.focus}</span>
                      </span>
                      {active && <TavyraIcon name="sys-dot-ok" size={16} className="shrink-0 text-accent-text" label="selected" />}
                    </button>
                  );
                })}
              </div>
              {process.env.NEXT_PUBLIC_DEMO_OPERATOR_ENABLED === "true" && (
                <TvField label="Controlled demo operator code" htmlFor="tvy-demo-code" hint="Required only for institutional demo identities in production">
                  <TvInput id="tvy-demo-code" name="demoOperatorCode" type="password" value={accessCode} onChange={(event) => setAccessCode(event.target.value)} autoComplete="off" spellCheck={false} maxLength={200} />
                </TvField>
              )}

              {error && (
                <p ref={errorRef} tabIndex={-1} role="alert" className="text-[12.5px] font-medium text-crit">{error}</p>
              )}

              <TvButton variant="primary" size="lg" iconEnd="nav-route" onClick={() => void begin()} loading={pending} disabled={pending}>
                {pending ? "Starting session…" : selected ? `Begin session as ${selected.name.split(" ")[0]}` : "Begin session"}
              </TvButton>

              {/* Permission preview for the selected identity */}
              {selected ? (
                <div className="flex flex-col gap-2 rounded-[var(--tvy-radius-md)] border border-line-subtle bg-[var(--tvy-color-surface-workspace)] p-3.5">
                  <p className="tvy-micro text-ink-3">GRANTED PERMISSIONS · {ROLE_META[selected.role].name.toUpperCase()}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {ROLE_PERMISSIONS[selected.role].map((p) => (
                      <TvBadge key={p} tone="info">{PERMISSION_LABELS[p]}</TvBadge>
                    ))}
                  </div>
                  <p className="tvy-body-s mt-1 text-ink-2">{ROLE_META[selected.role].summary}</p>
                </div>
              ) : (
                <p className="tvy-body-s text-ink-3">
                  Select an identity to preview exactly what its role can open. Institutional identities are
                  synthetic and clearly labelled.
                </p>
              )}

              <form className="flex flex-col gap-3 border-t border-line-subtle pt-4" onSubmit={(event) => { event.preventDefault(); void recover(); }}>
                <div>
                  <h2 className="tvy-h4 text-ink">Sign in on another device</h2>
                  <p className="tvy-body-s mt-1 text-ink-2">Request a secure email link. No password is stored.</p>
                </div>
                <TvField label="Account email" htmlFor="tvy-recovery-email">
                  <TvInput id="tvy-recovery-email" name="recoveryEmail" type="email" value={recoveryEmail} onChange={(event) => setRecoveryEmail(event.target.value)} placeholder="you@example.org" autoComplete="email" spellCheck={false} maxLength={160} required />
                </TvField>
                {recoveryMessage && <p role="status" className="text-[12.5px] text-ink-2">{recoveryMessage}</p>}
                <TvButton type="submit" variant="secondary" icon="comm-message" loading={recoveryPending} disabled={recoveryPending || recoveryEmail.trim().length < 5}>Email me a secure sign-in link</TvButton>
              </form>
            </div>
          )}
        </TvCard>

        <p className="tvy-micro px-1 text-ink-3">
          Sessions expire automatically (tour: 20 minutes · accounts: 8 hours) · production deployments integrate
          the institutional identity provider (OIDC/SAML) — the permission model is unchanged.
        </p>
      </motion.div>
    </div>
  );
}
