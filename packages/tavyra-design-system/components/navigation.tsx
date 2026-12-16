"use client";
/**
 * TAVYRA navigation — CommandNavigation sidebar, Topbar, Breadcrumbs,
 * WorkspaceSwitcher and the ⌘K CommandPalette (cmdk behaviour, TAVYRA skin).
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Command } from "cmdk";
import { AnimatePresence, motion } from "framer-motion";
import * as RDialog from "@radix-ui/react-dialog";
import { useMotion } from "@tavyra/motion";
import { TavyraIcon } from "@tavyra/icons";
import { TvBadge, TvIconButton, cx } from "./primitives";
import { RelayGlyph } from "@tavyra/glyphs";

/* ------------------------------- Brand marks ------------------------------- */

export function EmblemMark({ size = 28, accent = true }: { size?: number; accent?: boolean }) {
  return (
    <svg viewBox="0 0 128 128" width={size} height={size} aria-hidden focusable="false">
      <g fill="none" stroke="currentColor" strokeLinecap="round">
        <path d="M 50.40 105.85 A 44 44 0 1 1 77.60 105.85" strokeWidth={8} />
        <path d="M 69.56 32.49 A 32 32 0 0 1 69.56 95.51 M 58.44 95.51 A 32 32 0 0 1 58.44 32.49" strokeWidth={7} opacity={0.75} />
        <path d="M 70.84 45.21 A 20 20 0 0 1 70.84 82.79 M 57.16 82.79 A 20 20 0 0 1 57.16 45.21" strokeWidth={9} opacity={0.5} />
        <path d="M 64 28 L 64 44.5" strokeWidth={8} style={{ color: accent ? "var(--tvy-color-brand-accent)" : undefined }} />
        <path d="M 64 54.5 a 9.5 9.5 0 1 0 0.001 0 Z M 64 60.5 a 3.5 3.5 0 1 1 -0.001 0 Z" fill={accent ? "var(--tvy-color-brand-accent)" : "currentColor"} fillRule="evenodd" strokeWidth={0} />
      </g>
      <circle cx="58.67" cy="114.72" r="5.5" fill="var(--tvy-color-signal-incoming)" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return <span className={cx("font-display text-[17px] font-semibold tracking-[0.08em] text-ink", className)}>TAVYRA</span>;
}

/* ------------------------------ CommandNavigation ------------------------------ */

export interface NavSection {
  id: string;
  label: string;
  items: Array<{ id: string; label: string; icon?: string; badge?: string }>;
}

export function CommandNavigation({
  sections, active, onNavigate, glyphNav, onGlyphNav, collapsed, onToggle, footer,
}: {
  sections: NavSection[];
  active: string;
  onNavigate: (id: string) => void;
  glyphNav?: boolean;
  onGlyphNav?: (id: string) => void;
  collapsed: boolean;
  onToggle: () => void;
  footer?: ReactNode;
}) {
  return (
    <nav
      aria-label="Primary"
      className={cx(
        "flex h-full flex-col border-r border-line-subtle bg-workspace transition-[width] duration-[240ms] [transition-timing-function:var(--tvy-motion-easing-standard)]",
        collapsed ? "w-[64px]" : "w-[264px]"
      )}
    >
      <div className="flex h-14 items-center gap-3 border-b border-line-subtle px-4">
        <EmblemMark size={26} />
        {!collapsed && <Wordmark />}
        <TvIconButton icon="nav-layers" label={collapsed ? "Expand navigation" : "Collapse navigation"} size={28} className="ml-auto text-ink-3 hover:text-ink" onClick={onToggle} />
      </div>
      <div className="tvy-scrollbox flex-1 py-3">
        {sections.map((section) => (
          <div key={section.id} className="mb-4">
            {!collapsed && (
              <p className="tvy-micro px-4 pb-1.5 pt-1 text-ink-3">{section.label}</p>
            )}
            <ul className="flex flex-col gap-0.5 px-2">
              {section.items.map((item) => {
                const isActive = active === item.id;
                return (
                  <li key={item.id}>
                    <button
                      onClick={() => (glyphNav && onGlyphNav ? onGlyphNav(item.id) : onNavigate(item.id))}
                      aria-current={isActive ? "page" : undefined}
                      title={collapsed ? item.label : undefined}
                      className={cx(
                        "group relative flex h-10 w-full items-center gap-3 rounded-[var(--tvy-radius-md)] px-2.5 text-[13px] font-medium transition-colors duration-[120ms]",
                        "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--tvy-color-focus-ring)]",
                        isActive ? "bg-accent-subtle text-ink" : "text-ink-2 hover:bg-[var(--tvy-color-action-ghost)] hover:text-ink",
                        collapsed && "justify-center px-0"
                      )}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="nav-active"
                          className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-action"
                          transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
                        />
                      )}
                      {glyphNav ? (
                        <RelayGlyph glyph={item.id} size={collapsed ? 22 : 20} className="shrink-0 text-accent-text" />
                      ) : (
                        item.icon && <TavyraIcon name={item.icon} size={18} className="shrink-0 text-ink-3 group-hover:text-ink-2" />
                      )}
                      {!collapsed && <span className="truncate">{item.label}</span>}
                      {!collapsed && item.badge && (
                        <TvBadge tone="pending" className="ml-auto normal-case tracking-[0.02em]">{item.badge}</TvBadge>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      {footer && <div className="border-t border-line-subtle p-3">{footer}</div>}
    </nav>
  );
}

/* ---------------------------------- Topbar --------------------------------- */

export function Topbar({
  breadcrumbs, actions, workspace, workspaces, onWorkspace, onOpenPalette,
}: {
  breadcrumbs: readonly string[];
  actions?: ReactNode;
  workspace: string;
  workspaces: Array<{ id: string; label: string }>;
  onWorkspace: (id: string) => void;
  onOpenPalette: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line-subtle bg-canvas px-4">
      <WorkspaceSwitcher
        current={workspace}
        workspaces={workspaces}
        open={open}
        setOpen={setOpen}
        onSelect={(id) => { onWorkspace(id); setOpen(false); }}
      />
      <span aria-hidden className="h-5 w-px bg-[var(--tvy-color-border-divider)]" />
      <Breadcrumbs crumbs={breadcrumbs} className="hidden min-w-0 flex-1 sm:block" />
      <button
        onClick={onOpenPalette}
        className="flex h-8 items-center gap-2 rounded-[var(--tvy-radius-md)] border border-line px-3 text-[12px] text-ink-3 transition-colors hover:border-line-strong hover:text-ink-2 focus-visible:outline-2 focus-visible:outline-[var(--tvy-color-focus-ring)]"
        aria-label="Open command palette"
      >
        <TavyraIcon name="gov-audit" size={14} />
        <span className="hidden sm:inline">Search commands</span>
        <kbd className="tvy-mono-s hidden rounded border border-line-subtle bg-[var(--tvy-color-surface-sunken)] px-1 text-[10px] text-ink-3 sm:inline">⌘K</kbd>
      </button>
      {actions}
    </header>
  );
}

/* ------------------------------- Breadcrumbs ------------------------------- */

export function Breadcrumbs({
  crumbs,
  label = "Breadcrumb",
  className,
}: {
  crumbs: readonly string[];
  label?: string;
  className?: string;
}) {
  return (
    <nav aria-label={label} className={className ?? "min-w-0"}>
      <ol className="flex items-center gap-1.5 text-[13px]">
        {crumbs.map((b, i) => (
          <li key={`${b}-${i}`} className="flex min-w-0 items-center gap-1.5">
            {i > 0 && <span className="text-ink-3" aria-hidden>/</span>}
            <span
              aria-current={i === crumbs.length - 1 ? "page" : undefined}
              className={cx("truncate", i === crumbs.length - 1 ? "font-medium text-ink" : "text-ink-3")}
            >
              {b}
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/* ---------------------------- ContextualNavigation ------------------------- */

export function ContextualNavigation({
  title,
  items,
  activeId,
  onSelect,
}: {
  title: string;
  items: ReadonlyArray<{ id: string; label: string; icon?: string; badge?: string }>;
  activeId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <nav aria-label={title} className="flex flex-col gap-1">
      <p className="tvy-micro px-2 pb-1 text-ink-3">{title}</p>
      <ul className="flex flex-col gap-0.5">
        {items.map((item) => {
          const active = item.id === activeId;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onSelect(item.id)}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "flex h-10 w-full items-center gap-2.5 rounded-[var(--tvy-radius-md)] px-2.5 text-left text-[13px] font-medium transition-colors duration-[120ms]",
                  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--tvy-color-focus-ring)]",
                  active ? "bg-accent-subtle text-ink" : "text-ink-2 hover:bg-[var(--tvy-color-action-ghost)] hover:text-ink",
                )}
              >
                {item.icon && <TavyraIcon name={item.icon} size={16} className="shrink-0 text-ink-3" />}
                <span className="truncate">{item.label}</span>
                {item.badge && <TvBadge tone="neutral" className="ml-auto">{item.badge}</TvBadge>}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/* ----------------------------- WorkspaceSwitcher ---------------------------- */

export function WorkspaceSwitcher({
  current, workspaces, open, setOpen, onSelect,
}: {
  current: string; workspaces: Array<{ id: string; label: string }>;
  open: boolean; setOpen: (v: boolean) => void; onSelect: (id: string) => void;
}) {
  const cur = workspaces.find((w) => w.id === current) ?? workspaces[0];
  const rootRef = useRef<HTMLDivElement>(null);
  const { enabled } = useMotion();

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      rootRef.current?.querySelector<HTMLButtonElement>('[role="option"][aria-selected="true"]')?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  return (
    <div className="relative" ref={rootRef}>
      <button
        onClick={() => setOpen(!open)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
          }
          if (event.key === "Escape") setOpen(false);
        }}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="flex h-9 items-center gap-2 rounded-[var(--tvy-radius-md)] border border-line px-3 text-[13px] font-medium text-ink transition-colors hover:border-line-strong focus-visible:outline-2 focus-visible:outline-[var(--tvy-color-focus-ring)]"
      >
        <RelayGlyph glyph="relay-core" size={16} className="text-accent-text" />
        <span className="hidden max-w-[140px] truncate sm:inline">{cur?.label}</span>
        <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden><path d="m2.5 4.5 3.5 3.5 3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-[40]" onClick={() => setOpen(false)} aria-hidden />
            <motion.div
              role="listbox"
              aria-label="Switch workspace"
              initial={enabled ? { opacity: 0, y: -4, scale: 0.98 } : false}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={enabled ? { opacity: 0, y: -4, scale: 0.98 } : undefined}
              transition={{ duration: enabled ? 0.12 : 0, ease: [0.2, 0, 0, 1] }}
              className="tvy-shadow-high absolute left-0 top-11 z-[50] w-60 rounded-[var(--tvy-radius-lg)] border border-line bg-elevated p-1.5"
            >
              {workspaces.map((w, index) => (
                <button
                  key={w.id}
                  role="option"
                  aria-selected={w.id === current}
                  tabIndex={w.id === current ? 0 : -1}
                  onClick={() => onSelect(w.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      event.preventDefault();
                      setOpen(false);
                      rootRef.current?.querySelector<HTMLButtonElement>('[aria-haspopup="listbox"]')?.focus();
                      return;
                    }
                    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
                    event.preventDefault();
                    const next = event.key === "Home" ? 0 : event.key === "End" ? workspaces.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + workspaces.length) % workspaces.length;
                    const buttons = Array.from(event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []);
                    buttons[next]?.focus();
                  }}
                  className={cx(
                    "flex w-full items-center gap-2 rounded-[var(--tvy-radius-sm)] px-3 py-2 text-left text-[13px] transition-colors",
                    w.id === current ? "bg-accent-subtle text-ink" : "text-ink-2 hover:bg-[var(--tvy-color-action-ghost)] hover:text-ink",
                    "focus-visible:outline-2 focus-visible:outline-[var(--tvy-color-focus-ring)]"
                  )}
                >
                  <TavyraIcon name="nav-layers" size={14} className="text-ink-3" />
                  {w.label}
                </button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------- CommandPalette ----------------------------- */

export interface CommandDef {
  id: string;
  label: string;
  hint?: string;
  group: string;
  icon?: string;
  glyph?: string;
  run: () => void;
}

export function CommandPalette({
  open, onOpenChange, commands,
}: { open: boolean; onOpenChange: (v: boolean) => void; commands: CommandDef[] }) {
  const { enabled } = useMotion();
  return (
    <RDialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <RDialog.Portal forceMount>
            <RDialog.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-[60]"
                style={{ background: "var(--tvy-color-overlay-backdrop)" }}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: enabled ? 0.15 : 0 }}
              />
            </RDialog.Overlay>
            <RDialog.Content asChild forceMount aria-label="Command palette">
              <motion.div
                initial={enabled ? { opacity: 0, y: -8, scale: 0.98 } : false}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.98 }}
                transition={{ duration: 0.18, ease: [0, 0, 0.2, 1] }}
                className="tvy-mat-glass tvy-shadow-floating fixed left-1/2 top-[16vh] z-[60] w-[min(640px,calc(100vw-32px))] -translate-x-1/2 overflow-hidden rounded-[var(--tvy-radius-xl)] border border-line outline-none"
              >
                <RDialog.Title className="sr-only">Command palette</RDialog.Title>
                <Command label="Command palette" className="outline-none" loop>
                  <div className="flex items-center gap-3 border-b border-line-subtle px-4">
                    <TavyraIcon name="gov-audit" size={16} className="text-ink-3" />
                    <Command.Input
                      autoFocus
                      placeholder="Search views, themes, components and actions…"
                      className="h-12 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-3"
                    />
                    <kbd className="tvy-mono-s rounded border border-line-subtle px-1.5 py-0.5 text-[10px] text-ink-3">ESC</kbd>
                  </div>
                  <Command.List className="tvy-scrollbox max-h-[46vh] p-2">
                    <Command.Empty className="px-4 py-8 text-center text-[13px] text-ink-3">No matching command.</Command.Empty>
                    {Array.from(new Set(commands.map((c) => c.group))).map((group) => (
                      <Command.Group key={group} heading={group} className="[&_[cmdk-group-heading]]:tvy-micro [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-ink-3">
                        {commands.filter((c) => c.group === group).map((c) => (
                          <Command.Item
                            key={c.id}
                            value={`${c.label} ${c.hint ?? ""}`}
                            onSelect={() => { c.run(); onOpenChange(false); }}
                            className="flex cursor-pointer items-center gap-3 rounded-[var(--tvy-radius-md)] px-3 py-2.5 text-[13px] text-ink-2 outline-none data-[selected=true]:bg-accent-subtle data-[selected=true]:text-ink"
                          >
                            {c.glyph ? (
                              <RelayGlyph glyph={c.glyph} size={16} className="text-accent-text" />
                            ) : (
                              c.icon && <TavyraIcon name={c.icon} size={16} className="text-ink-3" />
                            )}
                            <span className="flex-1 truncate">{c.label}</span>
                            {c.hint && <span className="tvy-micro text-ink-3">{c.hint}</span>}
                          </Command.Item>
                        ))}
                      </Command.Group>
                    ))}
                  </Command.List>
                </Command>
              </motion.div>
            </RDialog.Content>
          </RDialog.Portal>
        )}
      </AnimatePresence>
    </RDialog.Root>
  );
}

/** Global ⌘K / Ctrl+K binding. */
export function useCommandPalette(open: boolean, setOpen: (v: boolean) => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);
}
