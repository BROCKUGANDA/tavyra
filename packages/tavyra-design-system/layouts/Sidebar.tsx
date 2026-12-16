"use client";
import type { ReactNode } from "react";
import { cx } from "../components/primitives";

/** Application shell rail wrapper — desktop sidebar container. */
export function Sidebar({
  label = "Primary navigation",
  className,
  children,
}: {
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <aside aria-label={label} className={cx("hidden h-full shrink-0 md:block", className)}>
      {children}
    </aside>
  );
}
