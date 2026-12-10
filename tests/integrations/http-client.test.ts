import "../integrations/setup";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { isBlockedAddress, readCappedText, safeFetch } from "@/lib/integrations/http-client";

let server: Server;
let base = "";

beforeAll(async () => {
  server = createServer((req, res) => {
    if (req.url === "/redirect-private") {
      res.writeHead(302, { location: "http://169.254.169.254/" });
      res.end();
      return;
    }
    if (req.url === "/slow-body") {
      res.writeHead(200, { "content-type": "application/json" });
      res.write("{");
      const timer = setTimeout(() => res.end('"ok":true}'), 700);
      res.on("close", () => clearTimeout(timer));
      return;
    }
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true }));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});
describe("SSRF protection", () => {
  it("blocks cloud metadata, private, loopback and link-local addresses", () => {
    for (const ip of [
      "169.254.169.254", "10.0.0.5", "172.16.0.1", "192.168.1.1", "127.0.0.1",
      "::1", "fe80::1", "fe90::1", "::ffff:7f00:1", "64:ff9b::a00:1", "0.0.0.0",
    ]) {
      expect(isBlockedAddress(ip)).toBe(true);
    }
    expect(isBlockedAddress("8.8.8.8")).toBe(false);
  });

  it("refuses loopback, metadata and localhost targets", async () => {
    // Refusal paths require the test-only loopback gate to be closed.
    process.env.TAVYRA_TEST_LOOPBACK = "0";
    try {
      await expect(safeFetch("http://127.0.0.1/")).rejects.toThrow(/loopback/i);
      await expect(safeFetch("http://169.254.169.254/")).rejects.toThrow();
      await expect(safeFetch("http://localhost/")).rejects.toThrow(/localhost/i);
    } finally {
      process.env.TAVYRA_TEST_LOOPBACK = "1";
    }
  });
  it("validates redirect hops", async () => {
    await expect(safeFetch(`${base}/redirect-private`, { allowLoopbackForTests: true })).rejects.toThrow(/blocked/i);
  });

  it("enforces per-connector host allowlists", async () => {
    await expect(safeFetch(`${base}/`, { allowLoopbackForTests: true, allowHosts: ["example.com"] })).rejects.toThrow(/allowlist/i);
  });

  it("rejects non-HTTP schemes", async () => {
    await expect(safeFetch("file:///etc/passwd")).rejects.toThrow(/refused/i);
  });

  it("requires HTTPS for external hosts and refuses URL-embedded credentials", async () => {
    await expect(safeFetch("http://example.com/")).rejects.toThrow(/https/i);
    await expect(safeFetch("https://user:password@example.com/")).rejects.toThrow(/credentials/i);
  });

  it("allows loopback fixtures only with the explicit test flag", async () => {
    const response = await safeFetch(`${base}/`, { allowLoopbackForTests: true });
    expect(response.status).toBe(200);
    await response.body?.cancel();
  });

  it("keeps the request timeout active while streaming the response body", async () => {
    const response = await safeFetch(`${base}/slow-body`, { allowLoopbackForTests: true, timeoutMs: 300 });
    await expect(readCappedText(response)).rejects.toThrow(/timed out/i);
  });
});
