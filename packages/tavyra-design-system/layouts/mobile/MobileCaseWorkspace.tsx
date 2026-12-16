"use client";
import type { ReactNode } from "react";
import { TvDrawer } from "../../components/overlays";

/** Dedicated mobile case workspace — full-width right drawer with safe-area body padding. */
export function MobileCaseWorkspace({
  open,
  onOpenChange,
  title,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
}) {
  return (
    <TvDrawer open={open} onOpenChange={onOpenChange} title={title} side="right" size="full">
      <div className="flex flex-col gap-5 pb-[max(1rem,env(safe-area-inset-bottom))]">{children}</div>
    </TvDrawer>
  );
}
