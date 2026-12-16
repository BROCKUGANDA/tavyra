"use client";
import { useState } from "react";
import { CommandNavigation, type NavSection } from "../components/navigation";
import { TvDrawer } from "../components/overlays";
import { TvIconButton } from "../components/primitives";

/** Dedicated mobile navigation — 48px FAB + full-height drawer with the command nav. */
export function MobileNavigation({
  sections,
  active,
  onNavigate,
}: {
  sections: NavSection[];
  active: string;
  onNavigate: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-[60] md:hidden">
        <TvIconButton
          icon="nav-grid"
          label="Open navigation"
          size={48}
          className="tvy-shadow-floating border border-line bg-elevated text-ink"
          onClick={() => setOpen(true)}
        />
      </div>
      <TvDrawer open={open} onOpenChange={setOpen} title="Navigation">
        <CommandNavigation
          sections={sections}
          active={active}
          onNavigate={(id) => {
            onNavigate(id);
            setOpen(false);
          }}
          collapsed={false}
          onToggle={() => setOpen(false)}
        />
      </TvDrawer>
    </>
  );
}
