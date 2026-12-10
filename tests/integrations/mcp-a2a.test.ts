import "../integrations/setup";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { db } from "@/lib/db";
import { discoverAgentCard, registerA2AAgent, submitA2ATask } from "@/lib/integrations/a2a";
import { discoverMcpTools, grantMcpTool, invokeMcpTool, registerMcpServer } from "@/lib/integrations/mcp";

let server: Server;
let base = "";

beforeAll(async () => {
  server = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk: Buffer) => { body += chunk.toString(); });
    req.on("end", () => {
      if (req.url === "/card.json") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ name: "Remote Atlas", url: base, capabilities: ["triage Assist"], authentication: { schemes: ["bearer"] } }));
        return;
      }
      if (req.url === "/bad-card.json") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ nope: true }));
        return;
      }
      if (req.url === "/tasks") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { status: "done", note: "untrusted remote output" } }));
        return;
      }
      if (req.url === "/nope") {
        // JSON-RPC servers report tool failures in-band on HTTP 200.
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ jsonrpc: "2.0", id: 1, error: { code: -32603, message: "simulated provider failure" } }));
        return;
      }
      let parsed: { method?: string } = {};
      try { parsed = JSON.parse(body) as { method?: string }; } catch { /* untrusted input — schema-checked below */ }
      if (parsed.method === "tools/list") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { tools: [{ name: "geocode", description: "untrusted server copy" }] } }));
        return;
      }
      if (parsed.method === "tools/call") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { geocoded: true } }));
        return;
      }
      res.writeHead(400, { "content-type": "application/json" });
      res.end(JSON.stringify({ jsonrpc: "2.0", id: 1, error: { code: -32601, message: "unknown method" } }));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("MCP registry", () => {
  it("refuses invocation without a grant", async () => {
    const server = await registerMcpServer({ name: "GIS MCP", endpoint: `${base}/mcp-nogrant`, tenantId: "t-mcp", actorId: "tester" });
    await expect(invokeMcpTool({ serverId: server.id, tenantId: "t-mcp", agent: "ORIN", tool: "gis.geocode", arguments: {} })).rejects.toThrow(/No grant/);
  });

  it("refuses grants outside the agent allowlist", async () => {
    const server = await registerMcpServer({ name: "GIS MCP 2", endpoint: `${base}/mcp-allowlist`, tenantId: "t-mcp", actorId: "tester" });
    await expect(grantMcpTool(server.id, "ATLAS", "geocode", "tester")).rejects.toThrow(/not on ATLAS/);
  });

  it("discovers and invokes granted tools through policy", async () => {
    const server = await registerMcpServer({ name: "GIS MCP 3", endpoint: `${base}/mcp-invoke`, tenantId: "t-mcp", actorId: "tester" });
    await grantMcpTool(server.id, "ORIN", "geocode", "tester");
    expect(await discoverMcpTools(server.id)).toContain("geocode");
    const { output } = await invokeMcpTool({ serverId: server.id, tenantId: "t-mcp", agent: "ORIN", tool: "geocode", arguments: { q: "Kampala" } });
    expect(output).toEqual({ geocoded: true });
  });

  it("surfaces remote tool errors as command failures", async () => {
    const server = await registerMcpServer({ name: "GIS MCP 4", endpoint: `${base}/nope`, tenantId: "t-mcp", actorId: "tester" });
    await grantMcpTool(server.id, "ORIN", "geocode", "tester");
    await expect(invokeMcpTool({ serverId: server.id, tenantId: "t-mcp", agent: "ORIN", tool: "geocode", arguments: {} })).rejects.toThrow(/MCP tool error/);
  });
});

describe("A2A registry", () => {
  it("validates Agent Cards before trusting them", async () => {
    const good = await registerA2AAgent({ name: "Remote", cardUrl: `${base}/card.json`, tenantId: "t-a2a", actorId: "tester" });
    const card = await discoverAgentCard(good.id);
    expect(card.name).toBe("Remote Atlas");
    expect(good.status).toBeDefined();

    const bad = await registerA2AAgent({ name: "Bad", cardUrl: `${base}/bad-card.json`, tenantId: "t-a2a", actorId: "tester" });
    await expect(discoverAgentCard(bad.id)).rejects.toThrow();
  });

  it("submits scoped tasks and validates results", async () => {
    const agent = await db.a2AAgent.findFirstOrThrow({ where: { cardUrl: `${base}/card.json` } });
    const { taskId, result } = await submitA2ATask({
      agentId: agent.id, tenantId: "t-a2a", actorId: "op-1", capability: "triage Assist", payload: { caseRef: "TAV-1" },
    });
    expect(taskId).toMatch(/^tavyra-a2a-/);
    expect(result).toEqual({ status: "done", note: "untrusted remote output" });
  });
});
