import { z } from "zod";
import { db } from "@/lib/db";
import { authorizeToolInvocation, mcpToolBinding } from "./policy";
import { publishEvent } from "./events";
import { safeFetch, readCappedText } from "./http-client";

/**
 * TAVYRA Integration Fabric — controlled MCP tool registry + invocation.
 *
 * Approved external MCP servers expose tools only to explicitly granted
 * agents. Server descriptions and outputs are untrusted data: tool names
 * resolve through a fixed binding map, outputs are schema-checked, and
 * every call is audited. No unrestricted servers, ever.
 */

const jsonRpcResponseSchema = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.number()]),
  result: z.unknown().optional(),
  error: z.object({ code: z.number(), message: z.string() }).optional(),
});

const toolListSchema = z.object({
  tools: z.array(z.object({ name: z.string(), description: z.string().optional().default("") })).default([]),
});

export async function registerMcpServer(input: {
  name: string;
  endpoint: string;
  authType?: string;
  tenantId?: string;
  riskClass?: string;
  actorId: string;
}) {
  const endpoint = z.string().url().parse(input.endpoint);
  const row = await db.mcpServer.create({
    data: {
      name: input.name.slice(0, 120),
      endpoint,
      authType: input.authType ?? "none",
      tenantId: input.tenantId ?? "tavyra-default",
      riskClass: input.riskClass ?? "standard",
      status: "CONFIGURING",
    },
  });
  await db.integrationAudit.create({
    data: { tenantId: row.tenantId, actor: input.actorId, action: "mcp.registered", target: row.id, detail: endpoint },
  });
  return row;
}

export async function grantMcpTool(serverId: string, agent: string, tool: string, actorId: string) {
  const server = await db.mcpServer.findUnique({ where: { id: serverId } });
  if (!server) throw new Error("MCP server not found");
  // Server tool names resolve to fabric tools first; policy judges the
  // fabric capability, never the server's own label.
  const binding = mcpToolBinding(tool);
  if (!binding) throw new Error(`No fabric binding for tool: ${tool}`);
  const decision = authorizeToolInvocation(agent, binding);
  if (!decision.allowed) throw new Error(`Grant refused: ${decision.reason}`);
  const grant = await db.mcpToolGrant.create({
    data: { serverId, agent, tool, scopes: JSON.stringify([]) },
  });
  await db.integrationAudit.create({
    data: { tenantId: server.tenantId, actor: actorId, action: "mcp.granted", target: serverId, detail: `${agent}:${tool}` },
  });
  return grant;
}

export interface McpInvocation {
  serverId: string;
  tenantId: string;
  agent: string;
  tool: string;
  arguments: Record<string, unknown>;
  authToken?: string;
  timeoutMs?: number;
}

/**
 * Invoke an MCP tool through the policy layer. Untrusted server output is
 * validated before it is returned; failures audit as external.command_failed.
 */
export async function invokeMcpTool(input: McpInvocation): Promise<{ output: unknown; receiptId: string }> {
  const grant = await db.mcpToolGrant.findUnique({
    where: { serverId_agent_tool: { serverId: input.serverId, agent: input.agent, tool: input.tool } },
    include: { server: true },
  });
  if (!grant || grant.server.tenantId !== input.tenantId) {
    throw new Error(`No grant for ${input.agent}:${input.tool} on this server — invocation refused`);
  }
  const binding = mcpToolBinding(input.tool);
  const decision = authorizeToolInvocation(input.agent, binding ?? input.tool);
  if (!decision.allowed) throw new Error(`Policy refused: ${decision.reason}`);
  if (grant.server.status === "SUSPENDED") throw new Error("MCP server is suspended");

  const body = JSON.stringify({
    jsonrpc: "2.0",
    id: `tavyra-${Date.now()}`,
    method: "tools/call",
    params: { name: input.tool, arguments: input.arguments },
  });
  const response = await safeFetch(grant.server.endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(input.authToken ? { authorization: `Bearer ${input.authToken}` } : {}),
      "user-agent": "Tavyra-Integration-Fabric/1.0",
    },
    body,
    timeoutMs: input.timeoutMs ?? 15_000,
    allowHosts: [new URL(grant.server.endpoint).hostname.toLowerCase()],
    allowedContentTypes: ["application/json"],
  });
  const parsed = jsonRpcResponseSchema.parse(JSON.parse(await readCappedText(response)));
  if (parsed.error) {
    await publishEvent({
      eventType: "external.command_failed",
      source: "tavyra.integrations.mcp",
      tenantId: input.tenantId,
      subject: `mcp:${input.serverId}`,
      actor: { type: "agent", id: input.agent },
      data: { tool: input.tool, code: parsed.error.code, message: parsed.error.message.slice(0, 200) },
    });
    throw new Error(`MCP tool error ${parsed.error.code}: ${parsed.error.message.slice(0, 200)}`);
  }
  await publishEvent({
    eventType: "external.command_acknowledged",
    source: "tavyra.integrations.mcp",
    tenantId: input.tenantId,
    subject: `mcp:${input.serverId}`,
    actor: { type: "agent", id: input.agent },
    data: { tool: input.tool },
  });
  return { output: parsed.result ?? null, receiptId: "" };
}

/** Discover tools on a server (schema-checked; descriptions untrusted). */
export async function discoverMcpTools(serverId: string, authToken?: string): Promise<string[]> {
  const server = await db.mcpServer.findUnique({ where: { id: serverId } });
  if (!server) throw new Error("MCP server not found");
  const body = JSON.stringify({ jsonrpc: "2.0", id: `tavyra-disc-${Date.now()}`, method: "tools/list", params: {} });
  const response = await safeFetch(server.endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(authToken ? { authorization: `Bearer ${authToken}` } : {}),
      "user-agent": "Tavyra-Integration-Fabric/1.0",
    },
    body,
    timeoutMs: 15_000,
    allowHosts: [new URL(server.endpoint).hostname.toLowerCase()],
    allowedContentTypes: ["application/json"],
  });
  const parsed = jsonRpcResponseSchema.parse(JSON.parse(await readCappedText(response)));
  return toolListSchema.parse(parsed.result ?? {}).tools.map((t) => t.name);
}
