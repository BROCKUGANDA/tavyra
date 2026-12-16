"use client";
/**
 * TAVYRA overlays — Dialog, Drawer, Popover, Tooltip, Tabs, Toast.
 * Radix provides the behaviour/ARIA contract; TAVYRA owns every pixel.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as RDialog from "@radix-ui/react-dialog";
import * as RPopover from "@radix-ui/react-popover";
import * as RTooltip from "@radix-ui/react-tooltip";
import * as RTabs from "@radix-ui/react-tabs";
import { AnimatePresence, motion } from "framer-motion";
import { useMotion } from "@tavyra/motion";
import { TvIconButton, TvProgress, cx } from "./primitives";
import { TavyraIcon } from "@tavyra/icons";

/* ---------------------------------- Dialog --------------------------------- */

/**
 * Restore focus to the trigger/control that was focused before a controlled
 * dialog or drawer opened. Radix only knows about an explicit Dialog.Trigger;
 * TAVYRA dialogs are opened by external buttons, so we capture focus while
 * closed and hand it back on close.
 */
function useReturnFocus(open: boolean) {
  const returnFocusRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (open) return;
    const capture = (event: FocusEvent) => {
      if (event.target instanceof HTMLElement) returnFocusRef.current = event.target;
    };
    document.addEventListener("focusin", capture);
    return () => document.removeEventListener("focusin", capture);
  }, [open]);
  return returnFocusRef;
}

function restoreReturnFocus(event: Event, target: HTMLElement | null) {
  if (target && document.contains(target)) {
    event.preventDefault();
    target.focus();
  }
}

export function TvDialog({
  open, onOpenChange, title, description, children, footer, size = "md",
}: {
  open: boolean; onOpenChange: (v: boolean) => void; title: string; description?: string;
  children?: ReactNode; footer?: ReactNode; size?: "md" | "lg";
}) {
  const { enabled } = useMotion();
  const returnFocusRef = useReturnFocus(open);
  return (
    <RDialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <RDialog.Portal forceMount>
            <RDialog.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-[80]"
                style={{ background: "var(--tvy-color-overlay-scrim)" }}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: enabled ? 0.18 : 0 }}
              />
            </RDialog.Overlay>
            <RDialog.Content
              asChild
              forceMount
              {...(description ? {} : { "aria-describedby": undefined })}
              className="fixed left-1/2 top-1/2 z-[80] w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2"
              onCloseAutoFocus={(event) => restoreReturnFocus(event, returnFocusRef.current)}
            >
              <motion.div
                initial={enabled ? { opacity: 0, scale: 0.97, y: 10 } : false}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={enabled ? { opacity: 0, scale: 0.98, y: 6 } : undefined}
                transition={{ duration: enabled ? 0.24 : 0, ease: [0, 0, 0.2, 1] }}
                className={cx(
                  "tvy-shadow-modal max-h-[min(86vh,720px)] overflow-y-auto rounded-[var(--tvy-radius-xl)] border border-line bg-overlay p-6 outline-none",
                  size === "md" ? "max-w-[560px]" : "max-w-[760px]"
                )}
              >
                <div className="mb-4 flex items-start justify-between gap-6">
                  <div>
                    <RDialog.Title className="tvy-h3 text-ink">{title}</RDialog.Title>
                    {description && <RDialog.Description className="tvy-body-s mt-1 text-ink-2">{description}</RDialog.Description>}
                  </div>
                  <RDialog.Close asChild>
                    <TvIconButton icon="sys-close" label="Close dialog" className="text-ink-3 hover:text-ink" />
                  </RDialog.Close>
                </div>
                {children}
                {footer && <div className="mt-6 flex justify-end gap-2">{footer}</div>}
              </motion.div>
            </RDialog.Content>
          </RDialog.Portal>
        )}
      </AnimatePresence>
    </RDialog.Root>
  );
}

/* ---------------------------------- Drawer --------------------------------- */

export function TvDrawer({
  open, onOpenChange, title, children, side = "left", size = "default",
}: {
  open: boolean; onOpenChange: (v: boolean) => void; title: string; children: ReactNode;
  side?: "left" | "right"; size?: "default" | "full";
}) {
  const { enabled } = useMotion();
  const returnFocusRef = useReturnFocus(open);
  return (
    <RDialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <RDialog.Portal forceMount>
            <RDialog.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-[70]"
                style={{ background: "var(--tvy-color-overlay-scrim)" }}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: enabled ? 0.18 : 0 }}
              />
            </RDialog.Overlay>
            <RDialog.Content
              asChild
              forceMount
              aria-describedby={undefined}
              onCloseAutoFocus={(event) => restoreReturnFocus(event, returnFocusRef.current)}
            >
              <motion.div
                initial={enabled ? { x: side === "left" ? "-100%" : "100%" } : false}
                animate={{ x: 0 }}
                exit={{ x: side === "left" ? "-100%" : "100%" }}
                transition={{ duration: enabled ? 0.36 : 0, ease: [0, 0, 0.2, 1] }}
                className={cx(
                  "tvy-shadow-floating fixed inset-y-0 z-[70] flex flex-col border-line bg-workspace outline-none",
                  size === "full" ? "w-screen max-w-none" : "w-[min(360px,88vw)]",
                  side === "left" ? "left-0 border-r" : "right-0 border-l"
                )}
              >
                <div className="flex h-14 items-center justify-between border-b border-line-subtle px-4">
                  <RDialog.Title className="tvy-h4 text-ink">{title}</RDialog.Title>
                  <RDialog.Close asChild>
                    <TvIconButton icon="sys-close" label="Close drawer" className="text-ink-3 hover:text-ink" />
                  </RDialog.Close>
                </div>
                <div className="tvy-scrollbox flex-1 p-4">{children}</div>
              </motion.div>
            </RDialog.Content>
          </RDialog.Portal>
        )}
      </AnimatePresence>
    </RDialog.Root>
  );
}

/* ---------------------------------- Popover -------------------------------- */

export function TvPopover({ trigger, children, align = "end", width }: { trigger: ReactNode; children: ReactNode; align?: "start" | "center" | "end"; width?: number }) {
  return (
    <RPopover.Root>
      <RPopover.Trigger asChild>{trigger}</RPopover.Trigger>
      <RPopover.Portal>
        <RPopover.Content
          align={align}
          sideOffset={8}
          style={width ? { width } : undefined}
          className="tvy-shadow-high z-[50] rounded-[var(--tvy-radius-lg)] border border-line bg-elevated p-4 outline-none"
        >
          {children}
        </RPopover.Content>
      </RPopover.Portal>
    </RPopover.Root>
  );
}

/* ---------------------------------- Tooltip -------------------------------- */

export function TvTooltip({ children, content, side = "top" }: { children: ReactNode; content: string; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <RTooltip.Provider delayDuration={120}>
      <RTooltip.Root>
        <RTooltip.Trigger asChild>{children}</RTooltip.Trigger>
        <RTooltip.Portal>
          <RTooltip.Content
            side={side}
            sideOffset={6}
            className="tvy-shadow-medium z-[50] rounded-[var(--tvy-radius-sm)] border border-line bg-elevated px-2.5 py-1.5 text-[12px] text-ink"
          >
            {content}
            <RTooltip.Arrow className="fill-[var(--tvy-color-surface-elevated)]" />
          </RTooltip.Content>
        </RTooltip.Portal>
      </RTooltip.Root>
    </RTooltip.Provider>
  );
}

/* ----------------------------------- Tabs ---------------------------------- */

export function TvTabs({ tabs, value, onValueChange }: { tabs: Array<{ id: string; label: string; icon?: string }>; value: string; onValueChange: (v: string) => void }) {
  return (
    <RTabs.Root value={value} onValueChange={onValueChange}>
      <RTabs.List aria-label="View sections" className="flex gap-1 border-b border-line-subtle">
        {tabs.map((t) => (
          <RTabs.Trigger
            key={t.id}
            value={t.id}
            className={cx(
              "relative flex items-center gap-2 px-3 pb-2.5 pt-1 text-[13px] font-medium transition-colors",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tvy-color-focus-ring)]",
              "data-[state=active]:text-ink data-[state=inactive]:text-ink-3 hover:data-[state=inactive]:text-ink-2"
            )}
          >
            {t.icon && <TavyraIcon name={t.icon} size={15} />}
            {t.label}
            <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-transparent data-[state=active]:bg-action" />
          </RTabs.Trigger>
        ))}
      </RTabs.List>
    </RTabs.Root>
  );
}

/* ----------------------------------- Toast --------------------------------- */
/** Original toast system — arrival explains provenance, dismissal is explicit. */

export interface ToastItem {
  id: number;
  title: string;
  body?: string;
  tone: "info" | "success" | "warning" | "danger";
  action?: { label: string; onClick: () => void };
}

const ToastCtx = createContext<{ push: (t: Omit<ToastItem, "id">) => void } | null>(null);

const TONE_META: Record<ToastItem["tone"], { icon: string; cls: string }> = {
  info: { icon: "sys-dot-info", cls: "text-info" },
  success: { icon: "sys-dot-ok", cls: "text-ok" },
  warning: { icon: "sys-dot-warn", cls: "text-warn" },
  danger: { icon: "sys-dot-crit", cls: "text-crit" },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef<Map<number, number>>(new Map());
  const { enabled } = useMotion();

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((toast) => toast.id !== id));
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
  }, []);

  const scheduleDismiss = useCallback((id: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.set(id, window.setTimeout(() => dismiss(id), 5200));
  }, [dismiss]);

  useEffect(() => () => {
    timers.current.forEach((timer) => clearTimeout(timer));
    timers.current.clear();
  }, []);

  const push = useCallback((toast: Omit<ToastItem, "id">) => {
    const id = nextId.current++;
    setItems((current) => [...current.slice(-4), { ...toast, id }]);
    scheduleDismiss(id);
  }, [scheduleDismiss]);

  const value = useMemo(() => ({ push }), [push]);

  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-[90] flex w-[min(420px,calc(100vw-24px))] flex-col gap-2">
        <AnimatePresence>
          {items.map((toast) => (
            <motion.div
              key={toast.id}
              layout={enabled}
              initial={enabled ? { opacity: 0, y: 14, scale: 0.98 } : false}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={enabled ? { opacity: 0, x: 24 } : undefined}
              transition={{ duration: enabled ? 0.18 : 0, ease: [0, 0, 0.2, 1] }}
              className="tvy-shadow-floating pointer-events-auto flex items-start gap-3 rounded-[var(--tvy-radius-lg)] border border-line bg-elevated p-4"
              role={toast.tone === "danger" ? "alert" : "status"}
              aria-live={toast.tone === "danger" ? "assertive" : "polite"}
              onMouseEnter={() => clearTimeout(timers.current.get(toast.id))}
              onMouseLeave={() => scheduleDismiss(toast.id)}
              onFocus={() => clearTimeout(timers.current.get(toast.id))}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) scheduleDismiss(toast.id);
              }}
            >
              <span className={cx("mt-0.5", TONE_META[toast.tone].cls)}>
                <TavyraIcon name={TONE_META[toast.tone].icon} size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-ink">{toast.title}</p>
                {toast.body && <p className="mt-0.5 text-[12px] leading-[1.45] text-ink-2">{toast.body}</p>}
                {toast.action && (
                  <button
                    onClick={() => { toast.action?.onClick(); dismiss(toast.id); }}
                    className="tvy-label mt-2 text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-[var(--tvy-color-focus-ring)]"
                  >
                    {toast.action.label}
                  </button>
                )}
              </div>
              <TvIconButton icon="nav-grid" label="Dismiss notification" size={24} className="text-ink-3 hover:text-ink" onClick={() => dismiss(toast.id)} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error("useToast requires <ToastProvider>");
  return ctx;
}

/** Inline alert strip (non-blocking feedback). */
export function TvAlert({ tone = "info", title, body, action }: { tone?: ToastItem["tone"]; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className={cx(
      "flex items-start gap-3 rounded-[var(--tvy-radius-md)] border p-3.5",
      tone === "success" && "border-ok-line bg-ok-bg",
      tone === "warning" && "border-warn-line bg-warn-bg",
      tone === "danger" && "border-crit-line bg-crit-bg",
      tone === "info" && "border-info-line bg-info-bg"
    )}>
      <span className={cx("mt-0.5", TONE_META[tone].cls)}><TavyraIcon name={TONE_META[tone].icon} size={15} /></span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold text-ink">{title}</p>
        {body && <p className="mt-0.5 text-[12.5px] leading-[1.5] text-ink-2">{body}</p>}
      </div>
      {action}
    </div>
  );
}

/** Long-running action card with genuine progress contract. */
export function TvLongAction({ title, stage, progress, elapsed, cancellable, onCancel }: {
  title: string; stage: string; progress?: number; elapsed?: string; cancellable?: boolean; onCancel?: () => void;
}) {
  return (
    <div className="rounded-[var(--tvy-radius-lg)] border border-line bg-panel p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] font-semibold text-ink">{title}</p>
        {cancellable && onCancel && (
          <button onClick={onCancel} className="tvy-micro text-ink-3 hover:text-ink-2 focus-visible:outline-2 focus-visible:outline-[var(--tvy-color-focus-ring)]">
            Cancel
          </button>
        )}
      </div>
      <p className="mt-1 text-[12.5px] text-ink-2">{stage}{elapsed && <span className="tvy-mono-s text-ink-3"> · {elapsed}</span>}</p>
      <div className="mt-3">
        <TvProgress indeterminate={progress == null} value={progress} label={title} />
      </div>
      {progress == null && (
        <p className="tvy-micro mt-2 text-ink-3">Progress reported by the operation when available — never estimated.</p>
      )}
    </div>
  );
}
