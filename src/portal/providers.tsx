"use client";
import type { ReactNode } from "react";
import { ThemeProvider } from "@/ds/theme";
import { ToastProvider } from "@/ds/overlays";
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
