"use client";
/**
 * TAVYRA core primitives — original components bound to semantic tokens.
 * Behaviour primitives (focus management, ARIA) come from Radix; the visual
 * identity is entirely TAVYRA: token-driven, art-directed, theme-aware.
 */
import {
  cloneElement, forwardRef, isValidElement, useId, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactElement, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from "react";
import * as RSwitch from "@radix-ui/react-switch";
import * as RCheckbox from "@radix-ui/react-checkbox";
import { motion } from "framer-motion";
import { useMotion } from "@tavyra/motion";
import { useHaptics, type HapticPattern } from "@tavyra/haptics";
import { TavyraIcon } from "@tavyra/icons";

export const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(" ");

/* --------------------------------- Button ---------------------------------- */

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "accentOutline";
export type ButtonSize = "sm" | "md" | "lg";

export interface TvButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: string;
  iconEnd?: string;
  loading?: boolean;
  /** Optional tactile confirmation (only fires when user enables haptics). */
  haptic?: HapticPattern;
  full?: boolean;
}

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary:
    "bg-action text-on-accent hover:bg-action-hover active:bg-action-active disabled:bg-[var(--tvy-color-action-disabled)] disabled:text-ink-disabled",
  secondary:
    "bg-transparent text-ink border border-line hover:bg-[var(--tvy-color-action-secondaryhover)] active:bg-[var(--tvy-color-action-ghost)] disabled:text-ink-disabled",
  ghost:
    "bg-transparent text-ink-2 hover:bg-[var(--tvy-color-action-ghost)] hover:text-ink active:bg-[var(--tvy-color-action-secondaryhover)] disabled:text-ink-disabled",
  danger:
    "bg-danger-action text-on-accent hover:bg-[var(--tvy-color-action-dangerhover)] disabled:opacity-40",
  accentOutline:
    "bg-transparent text-accent-text border border-[color-mix(in_srgb,var(--tvy-color-brand-accent)_45%,transparent)] hover:bg-accent-subtle disabled:text-ink-disabled",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "h-[var(--tvy-comp-button-heightsm)] px-3 text-[13px] gap-1.5 rounded-[var(--tvy-radius-sm)]",
  md: "h-[var(--tvy-comp-button-heightmd)] px-4 text-[13px] gap-2 rounded-[var(--tvy-radius-md)]",
  lg: "h-[var(--tvy-comp-button-heightlg)] px-5 text-[15px] gap-2 rounded-[var(--tvy-radius-md)]",
};

export const TvButton = forwardRef<HTMLButtonElement, TvButtonProps>(function TvButton(
  { variant = "secondary", size = "md", icon, iconEnd, loading, haptic, full, className, children, onClick, disabled, ...rest },
  ref
) {
  const { enabled } = useMotion();
  const { haptic: fire } = useHaptics();
  return (
    <motion.button
      ref={ref}
      whileTap={enabled ? { scale: 0.97 } : undefined}
      transition={useMotion().patterns.buttonPress(enabled)}
      className={cx(
        "tvy-touch-target inline-flex select-none items-center justify-center font-semibold tracking-[0.01em]",
        "transition-colors duration-[120ms] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tvy-color-focus-ring)]",
        BUTTON_SIZES[size], BUTTON_STYLES[variant], full && "w-full",
        (disabled || loading) && "cursor-not-allowed", className
      )}
      disabled={disabled || loading}
      onClick={(e) => {
        if (haptic) fire(haptic);
        onClick?.(e);
      }}
      {...(rest as object)}
    >
      {loading ? (
        <RelayPulse size={14} inline />
      ) : (
        icon && <TavyraIcon name={icon} size={size === "lg" ? 18 : 16} />
      )}
      {children}
      {iconEnd && <TavyraIcon name={iconEnd} size={size === "lg" ? 18 : 16} />}
    </motion.button>
  );
});

export function TvIconButton({
  icon, label, variant = "ghost", size = 36, className, onClick, ...rest
}: {
  icon: string; label: string; variant?: ButtonVariant; size?: number;
  className?: string; onClick?: () => void;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick">) {
  return (
    <button
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cx(
        "tvy-touch-target inline-flex items-center justify-center rounded-[var(--tvy-radius-md)] transition-colors duration-[120ms]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tvy-color-focus-ring)]",
        BUTTON_STYLES[variant],
        className
      )}
      style={{ width: size, height: size }}
      {...rest}
    >
      <TavyraIcon name={icon} size={Math.round(size * 0.5)} />
    </button>
  );
}

/* ---------------------------------- Badge ---------------------------------- */

export type BadgeTone = "neutral" | "accent" | "success" | "warning" | "danger" | "info" | "pending";

const TONES: Record<BadgeTone, string> = {
  neutral: "text-ink-2 border-line bg-transparent",
  accent: "text-accent-text border-[color-mix(in_srgb,var(--tvy-color-brand-accent)_35%,transparent)] bg-accent-subtle",
  success: "text-ok border-ok-line bg-ok-bg",
  warning: "text-warn border-warn-line bg-warn-bg",
  danger: "text-crit border-crit-line bg-crit-bg",
  info: "text-info border-info-line bg-info-bg",
  pending: "text-pending border-pending-line bg-pending-bg",
};

export function TvBadge({
  tone = "neutral", children, icon, dot, className, mono,
}: { tone?: BadgeTone; children: ReactNode; icon?: string; dot?: boolean; className?: string; mono?: boolean }) {
  return (
    <span className={cx(
      "inline-flex items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium uppercase tracking-[0.06em] leading-[22px]",
      mono && "tvy-mono normal-case tracking-[0]", TONES[tone], className
    )}>
      {dot && <StatusDot tone={tone} />}
      {icon && <TavyraIcon name={icon} size={12} />}
      {children}
    </span>
  );
}

const DOT_COLOR: Record<BadgeTone, string> = {
  neutral: "bg-[var(--tvy-color-text-muted)]",
  accent: "bg-accent",
  success: "bg-ok",
  warning: "bg-warn",
  danger: "bg-crit",
  info: "bg-info",
  pending: "bg-pending",
};

export function StatusDot({ tone = "neutral", pulse, className }: { tone?: BadgeTone; pulse?: boolean; className?: string }) {
  return (
    <span className={cx("relative inline-flex h-2 w-2 shrink-0", className)}>
      <span className={cx("h-2 w-2 rounded-full", DOT_COLOR[tone])} />
      {pulse && <span className={cx("absolute inset-0 rounded-full opacity-60 motion-safe:animate-[tvy-blip_1.6s_var(--tvy-motion-easing-standard)_infinite]", DOT_COLOR[tone])} />}
    </span>
  );
}

/* ---------------------------------- Fields --------------------------------- */

export function TvLabel({ children, htmlFor, hint, hintId }: { children: ReactNode; htmlFor?: string; hint?: string; hintId?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <label htmlFor={htmlFor} className="tvy-label text-ink-2">{children}</label>
      {hint && <span id={hintId} className="tvy-micro text-ink-3">{hint}</span>}
    </div>
  );
}

export function TvInput({ className, invalid, ...rest }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return (
    <input
      className={cx(
        "h-[var(--tvy-comp-input-height-md,var(--tvy-comp-button-heightmd))] w-full rounded-[var(--tvy-radius-md)] border px-3 text-[14px]",
        "bg-[var(--tvy-color-surface-sunken)] text-ink placeholder:text-ink-3",
        invalid ? "border-crit-line focus-visible:outline-[var(--tvy-color-status-dangerfg)]" : "border-line-strong",
        "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--tvy-color-focus-ring)]",
        "transition-colors duration-[120ms]", className
      )}
      aria-invalid={invalid || undefined}
      {...rest}
    />
  );
}

export function TvTextarea({ className, invalid, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  return (
    <textarea
      className={cx(
        "w-full rounded-[var(--tvy-radius-md)] border px-3 py-2 text-[14px] leading-[1.5]",
        "bg-[var(--tvy-color-surface-sunken)] text-ink placeholder:text-ink-3",
        invalid ? "border-crit-line" : "border-line-strong",
        "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--tvy-color-focus-ring)]",
        className
      )}
      aria-invalid={invalid || undefined}
      {...rest}
    />
  );
}

export function TvSelect({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select
        className={cx(
          "h-[var(--tvy-comp-button-heightmd)] w-full appearance-none rounded-[var(--tvy-radius-md)] border border-line-strong px-3 pr-8 text-[14px]",
          "bg-[var(--tvy-color-surface-sunken)] text-ink",
          "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--tvy-color-focus-ring)]",
          className
        )}
        {...rest}
      >
        {children}
      </select>
      <svg viewBox="0 0 12 12" width="12" height="12" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-3" aria-hidden>
        <path d="m2.5 4.5 3.5 3.5 3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

export function TvField({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string; children: ReactNode; htmlFor?: string }) {
  const generatedId = useId();
  const hintId = hint ? `${htmlFor ?? generatedId}-hint` : undefined;
  const errorId = error ? `${htmlFor ?? generatedId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  const control = isValidElement(children)
    ? cloneElement(children as ReactElement<{ "aria-describedby"?: string }>, {
        "aria-describedby": [(children as ReactElement<{ "aria-describedby"?: string }>).props["aria-describedby"], describedBy].filter(Boolean).join(" ") || undefined,
      })
    : children;

  return (
    <div className="flex flex-col gap-1.5">
      <TvLabel htmlFor={htmlFor} hint={hint} hintId={hintId}>{label}</TvLabel>
      {control}
      {error && (
        <p id={errorId} className="flex items-center gap-1 text-[12px] text-crit" role="alert">
          <TavyraIcon name="sys-dot-warn" size={13} /> {error}
        </p>
      )}
    </div>
  );
}

/* ------------------------------- Switch/Check ------------------------------- */

export function TvSwitch({ checked, onCheckedChange, label, disabled }: { checked: boolean; onCheckedChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <RSwitch.Root
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      aria-label={label}
      className={cx(
        "relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-[120ms]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tvy-color-focus-ring)]",
        checked ? "border-transparent bg-action" : "border-line bg-[var(--tvy-color-surface-sunken)]",
        disabled && "opacity-40 cursor-not-allowed"
      )}
    >
      <RSwitch.Thumb
        className={cx(
          "block h-4 w-4 translate-x-1 rounded-full transition-transform duration-[120ms] [transition-timing-function:var(--tvy-motion-easing-settle)]",
          checked ? "translate-x-[26px] bg-[var(--tvy-color-text-onaccent)]" : "bg-[var(--tvy-color-text-secondary)]"
        )}
      />
    </RSwitch.Root>
  );
}

export function TvCheckbox({ checked, onCheckedChange, label, disabled }: { checked: boolean; onCheckedChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <RCheckbox.Root
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      aria-label={label}
      className={cx(
        "flex h-5 w-5 items-center justify-center rounded-[5px] border transition-colors duration-[120ms]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tvy-color-focus-ring)]",
        checked ? "border-transparent bg-action text-on-accent" : "border-line bg-transparent text-transparent",
        disabled && "opacity-40"
      )}
    >
      <RCheckbox.Indicator>
        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden>
          <path d="m2.5 6.5 2.5 2.5 4.5-5.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </RCheckbox.Indicator>
    </RCheckbox.Root>
  );
}

/* --------------------------------- Surfaces -------------------------------- */

export type Elevation = "flat" | "low" | "medium" | "high" | "floating" | "modal" | "inset";

const ELEV: Record<Elevation, string> = {
  flat: "tvy-shadow-flat", low: "tvy-shadow-low", medium: "tvy-shadow-medium",
  high: "tvy-shadow-high", floating: "tvy-shadow-floating", modal: "tvy-shadow-modal",
  inset: "tvy-shadow-inset",
};

export function TvCard({
  children, className, elevation = "flat", padding = "p-5", as: Tag = "div", ...rest
}: {
  children: ReactNode; className?: string; elevation?: Elevation; padding?: string;
  as?: "div" | "section" | "article"; [k: string]: unknown;
}) {
  return (
    <Tag className={cx("rounded-[var(--tvy-radius-lg)] border border-line-subtle bg-panel", ELEV[elevation], padding, className)} {...rest}>
      {children}
    </Tag>
  );
}

export function TvPanelSection({ title, action, children, dense }: { title: string; action?: ReactNode; children: ReactNode; dense?: boolean }) {
  return (
    <section className={cx("flex flex-col", dense ? "gap-3" : "gap-4")}>
      <header className="flex items-center justify-between gap-3">
        <h3 className="tvy-label text-ink-2">{title}</h3>
        {action}
      </header>
      {children}
    </section>
  );
}

export function TvSeparator({ className, vertical }: { className?: string; vertical?: boolean }) {
  return vertical
    ? <div role="separator" className={cx("w-px self-stretch bg-[var(--tvy-color-border-divider)]", className)} />
    : <hr role="separator" className={cx("tvy-divider", className)} />;
}

/* --------------------------------- Skeleton -------------------------------- */

export function TvSkeleton({ className, rounded = "rounded-[var(--tvy-radius-md)]", style }: { className?: string; rounded?: string; style?: React.CSSProperties }) {
  return (
    <div
      aria-hidden
      className={cx(
        "bg-skeleton relative overflow-hidden",
        rounded,
        "after:absolute after:inset-0 after:translate-x-[-200%] after:bg-gradient-to-r after:from-transparent after:via-skeleton-hi after:to-transparent motion-safe:after:animate-[tvy-shimmer_1.6s_linear_infinite]",
        className
      )}
    />
  );
}

/* ------------------------------ ConfidenceMeter ----------------------------- */

export function ConfidenceMeter({ value, label = "Confidence", size = "md" }: { value: number; label?: string; size?: "sm" | "md" }) {
  const band = value >= 0.8 ? "success" : value >= 0.5 ? "warning" : "danger";
  const color = band === "success" ? "var(--tvy-color-status-successfg)" : band === "warning" ? "var(--tvy-color-status-warningfg)" : "var(--tvy-color-status-dangerfg)";
  return (
    <div className="flex items-center gap-2.5" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} aria-label={`${label} ${Math.round(value * 100)} percent`}>
      <div className={cx("relative overflow-hidden rounded-full bg-[var(--tvy-color-chart-track)]", size === "sm" ? "h-1 w-20" : "h-1.5 w-28")}>
        <div className="h-full rounded-full transition-[width] duration-[360ms] [transition-timing-function:var(--tvy-motion-easing-data)]" style={{ width: `${Math.round(value * 100)}%`, background: color }} />
      </div>
      <span className="tvy-num tvy-mono-s text-ink-2">{Math.round(value * 100)}%</span>
    </div>
  );
}

/* --------------------------------- Progress -------------------------------- */

export function TvProgress({ value, label, indeterminate }: { value?: number; label?: string; indeterminate?: boolean }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={indeterminate ? undefined : value != null ? Math.round(value) : undefined}
      className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--tvy-color-chart-track)]"
    >
      <div
        className={cx(
          "h-full rounded-full bg-action",
          indeterminate && "w-1/3 motion-safe:animate-[tvy-shimmer_1.4s_ease-in-out_infinite]"
        )}
        style={!indeterminate && value != null ? { width: `${Math.min(100, Math.max(0, value))}%`, transition: "width 360ms var(--tvy-motion-easing-data)" } : undefined}
      />
    </div>
  );
}

/* -------------------------------- EmptyState -------------------------------- */

export function EmptyState({ icon = "sys-dot-info", title, body, action }: { icon?: string; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[var(--tvy-radius-lg)] border border-dashed border-line px-8 py-12 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-line text-ink-3">
        <TavyraIcon name={icon} size={20} />
      </span>
      <div>
        <p className="text-[15px] font-semibold text-ink">{title}</p>
        {body && <p className="mx-auto mt-1 max-w-[42ch] text-[13px] leading-[1.5] text-ink-3">{body}</p>}
      </div>
      {action}
    </div>
  );
}

/* -------------------------------- RelayPulse ------------------------------- */
/** Minimal inline brand loading mark (the Relay Core, pulsing). */
export function RelayPulse({ size = 24, inline }: { size?: number; inline?: boolean }) {
  return (
    <span className={cx("relative inline-flex", inline && "align-[-2px]")}>
      <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden>
        <g fill="none" stroke="currentColor" strokeLinecap="round">
          <path d="M24 6 A18 18 0 1 1 8.3 33" strokeWidth={3} opacity={0.85} className="origin-center motion-safe:animate-[spin_3.2s_linear_infinite]" />
          <path d="M27.5 13.5 A13 13 0 1 1 13.8 29.5" strokeWidth={2.5} opacity={0.55} />
          <circle cx="24" cy="24" r="3.5" fill="currentColor" stroke="none" className="motion-safe:animate-[tvy-core-pulse_1.6s_var(--tvy-motion-easing-standard)_infinite]" />
        </g>
      </svg>
    </span>
  );
}

/* ------------------------------ Segment control ----------------------------- */

export function TvSegmented<T extends string>({
  options, value, onChange, label,
}: { options: Array<{ value: T; label: string }>; value: T; onChange: (v: T) => void; label: string }) {
  const { enabled } = useMotion();
  const groupId = useId();
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-[var(--tvy-radius-md)] border border-line p-0.5">
      {options.map((option, index) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => {
              if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
              event.preventDefault();
              const delta = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
              const next = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 : (index + delta + options.length) % options.length;
              const nextOption = options[next];
              if (!nextOption) return;
              onChange(nextOption.value);
              const buttons = Array.from(event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]') ?? []);
              buttons[next]?.focus();
            }}
            className={cx(
              "relative rounded-[calc(var(--tvy-radius-md)-2px)] px-3 py-1 text-[12px] font-medium transition-colors duration-[120ms]",
              "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--tvy-color-focus-ring)]",
              active ? "text-ink" : "text-ink-3 hover:text-ink-2"
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${groupId}-${label}`}
                className="absolute inset-0 rounded-[inherit] bg-[var(--tvy-color-action-secondaryhover)]"
                transition={{ duration: enabled ? 0.12 : 0, ease: [0.2, 0, 0, 1] }}
              />
            )}
            <span className="relative">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Section heading used across portal views (editorial structure). */
export function SectionHeading({ eyebrow, title, children, id }: { eyebrow?: string; title: string; children?: ReactNode; /** Optional heading id so sections can reference it via aria-labelledby. */ id?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      {eyebrow && <p className="tvy-micro text-accent-text">{eyebrow}</p>}
      <h2 id={id} className="tvy-h2 text-ink">{title}</h2>
      {children && <div className="tvy-body-s max-w-[68ch] leading-[1.6] text-ink-2">{children}</div>}
    </div>
  );
}

/** Copy-to-clipboard chip for token names. */
export function TokenChip({ name }: { name: string }) {
  const [copied, setCopied] = useState(false);
  const id = useId();
  return (
    <button
      key={id}
      onClick={() => {
        navigator.clipboard?.writeText(name).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1200);
        }).catch(() => undefined);
      }}
      title={`Copy ${name}`}
      className="tvy-mono-s inline-flex items-center gap-1 rounded-[var(--tvy-radius-xs)] bg-[var(--tvy-color-surface-sunken)] px-1.5 py-0.5 text-ink-2 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-[var(--tvy-color-focus-ring)]"
    >
      {name}
      {copied && <TavyraIcon name="sys-dot-ok" size={10} label="copied" />}
    </button>
  );
}
