import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Per-request Content-Security-Policy with a nonce.
 *
 * The nonce removes `script-src 'unsafe-inline'`: Next.js attaches it to its
 * own bootstrap scripts, and the pre-hydration theme script in the root layout
 * reads it from `x-nonce`. `strict-dynamic` then lets those trusted scripts
 * load the dynamic chunks. Inline styles keep `'unsafe-inline'` because Radix
 * and the design system set style attributes that nonces cannot cover.
 *
 * This runs as a Proxy (Next 16's renamed middleware) and requires dynamic
 * rendering, which the portal already is: every page is a request-time shell.
 */
const isProduction = process.env.NODE_ENV === "production";

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const contentSecurityPolicy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isProduction ? "" : " 'unsafe-eval'"}`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob:",
    `connect-src 'self'${isProduction ? "" : " ws: wss:"}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isProduction ? ["upgrade-insecure-requests"] : []),
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", contentSecurityPolicy);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", contentSecurityPolicy);
  return response;
}

export const config = {
  matcher: [
    {
      // Everything except build output and the favicon; API responses keep the
      // header too, matching the previous next.config-wide policy.
      source: "/((?!_next/static|_next/image|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
