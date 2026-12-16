import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Sora, Inter, IBM_Plex_Mono } from "next/font/google";
import { THEMES } from "@tavyra/generated/tokens";
import { LegacyHashRedirect } from "@/portal/legacy-hash-redirect";
import "./globals.css";

/**
 * TAVYRA typographic identity.
 * Sora — display + editorial headings. Inter — interface/body.
 * IBM Plex Mono — IDs, coordinates, logs, timestamps, technical metadata.
 * All three are open-licensed (SIL OFL). Delivered as real licensed font
 * files through next/font (self-hosted at build time, no runtime CDN).
 */
const sora = Sora({
  subsets: ["latin"],
  variable: "--font-tvy-display",
  display: "swap",
});
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-tvy-sans",
  display: "swap",
});
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-tvy-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "TAVYRA — Civic intelligence infrastructure · The Living Relay",
    template: "%s · TAVYRA",
  },
  description:
    "TAVYRA turns community reports into persistent, accountable agent cases with privacy-aware intake, deterministic triage and an auditable event trail. Built on an original, fully traceable design system.",
  applicationName: "TAVYRA",
  authors: [{ name: "TAVYRA — AI Azimara" }],
  keywords: ["civic intelligence", "provenance", "evidence chain", "agent workflows", "design system", "TAVYRA"],
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }] },
  alternates: { canonical: "/" },
  openGraph: {
    title: "TAVYRA — The Living Relay",
    description:
      "Civic intelligence infrastructure: privacy-aware agent intake, persistent case records and an auditable relay grounded in real submissions.",
    siteName: "TAVYRA",
    type: "website",
    images: [{ url: "/og-tavyra.png", width: 1200, height: 630, alt: "TAVYRA — private intake, accountable action" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "TAVYRA — The Living Relay",
    description: "Privacy-aware agent intake, human approval and a verifiable case event chain.",
    images: ["/og-tavyra.png"],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: THEMES.abyss["color-surface-canvas"],
  width: "device-width",
  initialScale: 1,
};

/**
 * First-paint theme + motion + haptic preference initialization.
 * Runs before hydration; prevents incorrect-theme flash (SSR/CSR contract).
 * Defaults to ABYSS, the primary operating environment.
 */
const themeInit = `
(function(){
  try {
    var t = localStorage.getItem("tvy-theme");
    var m = localStorage.getItem("tvy-motion");
    var h = localStorage.getItem("tvy-haptics");
    if (t !== "abyss" && t !== "porcelain" && t !== "obsidian") t = "abyss";
    document.documentElement.setAttribute("data-theme", t);
    document.documentElement.setAttribute("data-motion", m === "off" ? "off" : m === "on" ? "on" : window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "off" : "on");
    if (h === "on") document.documentElement.setAttribute("data-haptics", "on");
  } catch (e) {
    document.documentElement.setAttribute("data-theme", "abyss");
    document.documentElement.setAttribute("data-motion", "on");
  }
})();
`;

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Per-request script nonce issued by src/proxy.ts. Reading headers makes
  // this layout (and the shell) dynamically rendered, which nonces require.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    // Font variables MUST live on <html>, not <body>: the generated token
    // layer declares `--tvy-typography-family-*: var(--font-tvy-*) …` at the
    // root selector, and custom properties resolve their var() references at
    // the element where the property itself is declared. On <body> the chain
    // would resolve to guaranteed-invalid for every descendant.
    <html
      lang="en"
      data-theme="abyss"
      data-motion="on"
      suppressHydrationWarning
      className={`${sora.variable} ${inter.variable} ${plexMono.variable}`}
    >
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body className="antialiased">
        <LegacyHashRedirect />
        {children}
      </body>
    </html>
  );
}
