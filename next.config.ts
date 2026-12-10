import type { NextConfig } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
if (process.env.NODE_ENV === "production") {
  let parsed: URL | undefined;
  try { parsed = siteUrl ? new URL(siteUrl) : undefined; } catch { parsed = undefined; }
  if (!parsed || parsed.protocol !== "https:" || ["localhost", "127.0.0.1", "::1"].includes(parsed.hostname)) {
    throw new Error("NEXT_PUBLIC_SITE_URL must be the canonical HTTPS origin in production.");
  }
}

const isProduction = process.env.NODE_ENV === "production";
/**
 * CSP is issued per-request with a script nonce by `src/proxy.ts` (Next 16's
 * Proxy convention), so it is deliberately absent from these static headers.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains; preload" }]
    : []),
];

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingIncludes: {
    "/api/**/*": ["./node_modules/@prisma/**/*", "./node_modules/.prisma/**/*"],
  },
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  devIndicators: false,
  reactStrictMode: true,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
