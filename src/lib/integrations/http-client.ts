import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { ConnectorError } from "./sdk";

/**
 * TAVYRA Integration Fabric — SSRF-hardened outbound HTTP client.
 *
 * Every external call resolves DNS first and rejects private, loopback,
 * link-local and cloud-metadata targets — including redirect hops. No
 * connector can use the fabric to reach internal infrastructure.
 */

export interface SafeFetchOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: string | undefined;
  timeoutMs?: number;
  maxBytes?: number;
  allowedContentTypes?: string[] | undefined;
  /** Extra per-connector host allowlist (exact hostnames). */
  allowHosts?: string[] | undefined;
  /**
   * Test-only escape hatch for local fixture servers. Never set in
   * production code paths — tests pass it explicitly.
   */
  allowLoopbackForTests?: boolean | undefined;
}

const CLOUD_METADATA_IPS: Record<string, true> = { "169.254.169.254": true, "100.100.100.200": true, "fd00:ec2::254": true };
function ipv4Blocked(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 10) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 192 && b === 0) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if ((a === 198 && b === 51 && parts[2] === 100) || (a === 203 && b === 0 && parts[2] === 113)) return true;
  if (a === 0) return true;
  if (a >= 224) return true;
  return false;
}

function ipv6Groups(ip: string): number[] | null {
  let normalized = ip.toLowerCase().split("%")[0];
  const dotted = normalized.match(/(?:^|:)(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/)?.[1];
  if (dotted) {
    const bytes = dotted.split(".").map(Number);
    if (bytes.some((value) => !Number.isInteger(value) || value < 0 || value > 255)) return null;
    const embedded = `${((bytes[0] << 8) | bytes[1]).toString(16)}:${((bytes[2] << 8) | bytes[3]).toString(16)}`;
    normalized = `${normalized.slice(0, -dotted.length)}${embedded}`;
  }
  const halves = normalized.split("::");
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - left.length - right.length;
  if ((halves.length === 1 && missing !== 0) || missing < 0) return null;
  const groups = [...left, ...Array.from({ length: missing }, () => "0"), ...right];
  if (groups.length !== 8 || groups.some((group) => !/^[0-9a-f]{1,4}$/.test(group))) return null;
  return groups.map((group) => Number.parseInt(group, 16));
}

function ipv6Blocked(ip: string): boolean {
  const groups = ipv6Groups(ip);
  if (!groups) return true;
  const [first, second, third, , , sixth, seventh, eighth] = groups;
  if (groups.every((group) => group === 0) || (groups.slice(0, 7).every((group) => group === 0) && eighth === 1)) return true;
  if ((first & 0xfe00) === 0xfc00 || (first & 0xffc0) === 0xfe80 || (first & 0xff00) === 0xff00) return true;
  if (groups.slice(0, 5).every((group) => group === 0) && sixth === 0xffff) {
    return ipv4Blocked(`${seventh >> 8}.${seventh & 0xff}.${eighth >> 8}.${eighth & 0xff}`);
  }
  if (groups.slice(0, 6).every((group) => group === 0)) return true;
  if (first === 0x0064 && second === 0xff9b && groups.slice(2, 6).every((group) => group === 0)) {
    return ipv4Blocked(`${seventh >> 8}.${seventh & 0xff}.${eighth >> 8}.${eighth & 0xff}`);
  }
  if (first === 0x2002 && ipv4Blocked(`${second >> 8}.${second & 0xff}.${third >> 8}.${third & 0xff}`)) return true;
  if (first === 0x2001 && (second === 0 || second === 0x0db8)) return true;
  return (first & 0xe000) !== 0x2000;
}

export function isBlockedAddress(ip: string): boolean {
  if (CLOUD_METADATA_IPS[ip]) return true;
  if (isIP(ip) === 4) return ipv4Blocked(ip);
  if (isIP(ip) === 6) return ipv6Blocked(ip);
  return true;
}

function timedResponse(response: Response, controller: AbortController, timer: ReturnType<typeof setTimeout>, timeoutMs: number): Response {
  if (!response.body) {
    clearTimeout(timer);
    return response;
  }
  const reader = response.body.getReader();
  const body = new ReadableStream<Uint8Array>({
    async pull(stream) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          clearTimeout(timer);
          stream.close();
        } else {
          stream.enqueue(value);
        }
      } catch (error) {
        clearTimeout(timer);
        stream.error(controller.signal.aborted
          ? new ConnectorError("timeout", `Request timed out after ${timeoutMs}ms`, true)
          : error);
      }
    },
    async cancel(reason) {
      clearTimeout(timer);
      await reader.cancel(reason);
    },
  });
  const timed = new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
  Object.defineProperties(timed, {
    url: { value: response.url },
    redirected: { value: response.redirected },
    type: { value: response.type },
  });
  return timed;
}

async function assertSafeTarget(url: URL, options: SafeFetchOptions): Promise<void> {
  // Integration contract tests run fixture servers on loopback. The gate is
  // a process environment flag — never a database, request or UI setting —
  // so production deployments cannot enable it through the application.
  const testLoopback = process.env.TAVYRA_TEST_LOOPBACK === "1";
  const host = url.hostname.toLowerCase();
  const loopbackHost = host === "localhost" || host === "127.0.0.1" || host === "[::1]";
  if (url.username || url.password) {
    throw new ConnectorError("forbidden", "Refused URL-embedded credentials", false);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new ConnectorError("forbidden", `Refused non-HTTP(S) URL: ${url.protocol}`, false);
  }
  if (options.allowHosts && !options.allowHosts.includes(url.hostname.toLowerCase())) {
    throw new ConnectorError("forbidden", `Host not on connector allowlist: ${url.hostname}`, false);
  }
  if (host === "localhost" && !options.allowLoopbackForTests && !testLoopback) {
    throw new ConnectorError("forbidden", "Refused localhost target", false);
  }
  let addresses: Array<{ address: string }>;
  try {
    addresses = await lookup(host, { all: true });
  } catch {
    throw new ConnectorError("upstream", `DNS resolution failed for ${host}`, true);
  }
  for (const { address } of addresses) {
    const loopback = address === "127.0.0.1" || address === "::1";
    if (loopback && !options.allowLoopbackForTests && !testLoopback) {
      throw new ConnectorError("forbidden", `Refused loopback target: ${address}`, false);
    }
    if (!loopback && isBlockedAddress(address)) {
      throw new ConnectorError("forbidden", `Refused blocked network target: ${address}`, false);
    }
  }
  if (url.protocol === "http:" && !(loopbackHost && (options.allowLoopbackForTests || testLoopback))) {
    throw new ConnectorError("forbidden", "Refused non-TLS HTTP target; HTTPS is required", false);
  }
}

/**
 * Fetch with DNS validation, manual redirect validation, timeout,
 * response-size cap and content-type enforcement.
 */
export async function safeFetch(url: string, options: SafeFetchOptions = {}): Promise<Response> {
  const timeoutMs = options.timeoutMs ?? 10_000;
  const maxBytes = options.maxBytes ?? 2_000_000;
  let current = new URL(url);
  for (let hop = 0; hop <= 3; hop++) {
    await assertSafeTarget(current, options);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response: Response;
    try {
      response = await fetch(current.toString(), {
        method: options.method ?? "GET",
        headers: options.headers,
        body: options.body,
        redirect: "manual",
        signal: controller.signal,
      });
    } catch (error) {
      clearTimeout(timer);
      if (error instanceof Error && error.name === "AbortError") {
        throw new ConnectorError("timeout", `Request timed out after ${timeoutMs}ms`, true);
      }
      throw new ConnectorError("upstream", error instanceof Error ? error.message.slice(0, 200) : "request failed", true);
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      await response.body?.cancel().catch(() => undefined);
      clearTimeout(timer);
      if (!location || hop === 3) {
        throw new ConnectorError("upstream", "Redirect without location or too many redirects", true);
      }
      current = new URL(location, current);
      continue;
    }
    if (!response.ok) {
      const kind = response.status === 401 || response.status === 403
        ? "auth"
        : response.status === 429
          ? "rate_limit"
          : "upstream";
      await response.body?.cancel().catch(() => undefined);
      clearTimeout(timer);
      throw new ConnectorError(kind, `Upstream responded with HTTP ${response.status}`, kind === "rate_limit" || response.status >= 500);
    }
    if (options.allowedContentTypes) {
      const contentType = (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
      if (!options.allowedContentTypes.includes(contentType)) {
        await response.body?.cancel().catch(() => undefined);
        clearTimeout(timer);
        throw new ConnectorError("malformed", `Unexpected content type: ${contentType || "none"}`, false);
      }
    }
    const length = Number(response.headers.get("content-length") ?? "0");
    if (length > maxBytes) {
      await response.body?.cancel().catch(() => undefined);
      clearTimeout(timer);
      throw new ConnectorError("malformed", `Response exceeds ${maxBytes} byte cap`, false);
    }
    return timedResponse(response, controller, timer, timeoutMs);
  }
  throw new ConnectorError("upstream", "Redirect chain exhausted", true);
}

/** Read a capped text body from a safe response. */
export async function readCappedText(response: Response, maxBytes = 2_000_000): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new ConnectorError("malformed", `Response body exceeds ${maxBytes} byte cap`, false);
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}
