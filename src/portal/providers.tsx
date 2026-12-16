"use client";
import type { ReactNode } from "react";
import { ThemeProvider } from "@tavyra/theme";
import { ToastProvider } from "@tavyra/components/overlays";
import { SessionProvider } from "@/lib/rbac";

/** Client providers shared by every route (landing, auth, app, DS portal). */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <ToastProvider>
        <SessionProvider>{children}</SessionProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
