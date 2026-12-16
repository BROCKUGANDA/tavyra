"use client";
import { useMemo, useState } from "react";
import { LandingView } from "./landing";
import { useAppNavigate } from "./app-shell";
import { useSession, ROLE_META } from "@/lib/rbac";
import { CommandPalette, useCommandPalette } from "@tavyra/components/navigation";
import { useTavyraPrefs, THEME_LABELS } from "@tavyra/theme";
import { useToast } from "@tavyra/components/overlays";
import { ROUTES, hrefFor } from "@/lib/route-permissions";
import { SkipLink } from "@tavyra/accessibility/SkipLink";
import type { CommandDef } from "@tavyra/components/navigation";

/**
 * Landing route body (Phase 4): real `/` with the ⌘K palette wired —
 * the palette the hash shell provided is preserved on the public surface.
 */
export function LandingPage() {
  const navigate = useAppNavigate();
  const { user, session, can } = useSession();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { setTheme, motion: motionPref, setMotion, haptics, setHaptics } = useTavyraPrefs();
  const { push } = useToast();

  useCommandPalette(paletteOpen, setPaletteOpen);

  const commands = useMemo<CommandDef[]>(() => {
    const navCommands: CommandDef[] = ROUTES.filter((r) => {
      if (r.id === "auth") return false;
      if (r.public) return true;
      return user && r.permission ? can(r.permission) : false;
    }).map((r) => ({
      id: `view-${r.id}`,
      label: `Go to ${r.label}`,
      hint: r.admin ? "admin" : r.public ? "public" : "workspace",
      group: "Navigate",
      icon: r.admin ? "sec-lock" : "nav-route",
      run: () => navigate(r.id),
    }));

    const sessionCommands: CommandDef[] = user
      ? [
          { id: "account", label: "Open account & preferences", hint: "session", group: "Session", icon: "sec-shield", run: () => navigate("account") },
          { id: "workspace", label: `Open ${ROLE_META[user.role].homeLabel}`, hint: "workspace", group: "Session", icon: "nav-route", run: () => navigate("dashboard") },
        ]
      : [
          { id: "tour", label: "Start the one-click demo tour", hint: "20 min · read-only", group: "Session", icon: "a11y-focus", run: () => navigate("auth") },
          { id: "signup", label: "Create free account", hint: "contributor", group: "Session", icon: "sec-shield", run: () => navigate("signup") },
          { id: "signin-demo", label: "Sign in with a demo identity", hint: "session", group: "Session", icon: "sec-shield", run: () => navigate("auth") },
        ];

    const prefCommands: CommandDef[] = [
      ...(["abyss", "porcelain", "obsidian"] as const).map((t) => ({
        id: `theme-${t}`, label: `Switch theme: ${THEME_LABELS[t].name}`, hint: THEME_LABELS[t].appearance, group: "Preferences",
        icon: "a11y-contrast", run: () => { setTheme(t); push({ title: `Theme: ${THEME_LABELS[t].name}`, body: THEME_LABELS[t].description, tone: "info" }); },
      })),
      { id: "motion-toggle", label: motionPref === "on" ? "Reduce interface motion" : "Enable interface motion", hint: "preference", group: "Preferences", icon: "a11y-motion", run: () => { setMotion(motionPref === "on" ? "off" : "on"); } },
      { id: "haptics-toggle", label: haptics === "on" ? "Disable haptic feedback" : "Enable haptic feedback (supported devices)", hint: "preference", group: "Preferences", icon: "agent-waveform", run: () => { setHaptics(haptics === "on" ? "off" : "on"); } },
    ];

    void session;
    return [...navCommands, ...sessionCommands, ...prefCommands];
  }, [user, session, can, navigate, setTheme, setMotion, setHaptics, motionPref, haptics, push]);

  return (
    <div className="flex h-dvh overflow-hidden bg-canvas">
      <SkipLink />
      <main id="tvy-main" className="tvy-scrollbox relative flex-1" tabIndex={-1} aria-label="TAVYRA platform">
        <LandingView onNavigate={navigate} onOpenPalette={() => setPaletteOpen(true)} user={user} />
      </main>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} commands={commands} />
      <span className="sr-only" aria-hidden data-href={hrefFor("landing")} />
    </div>
  );
}
