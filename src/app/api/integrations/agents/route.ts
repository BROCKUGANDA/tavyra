import { z } from "zod";
import { db } from "@/lib/db";
import { discoverMcpTools, grantMcpTool, invokeMcpTool, registerMcpServer } from "@/lib/integrations/mcp";
import { discoverAgentCard, registerA2AAgent, submitA2ATask } from "@/lib/integrations/a2a";
import { ok, parseJsonBody, requirePermission } from "@/lib/integrations/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const gate = await requirePermission(request, "integrations.view");
  if (!gate.ok) return gate.response;
  const [servers, agents] = await Promise.all([
    db.mcpServer.findMany({
      where: { tenantId: gate.guard.tenantId },
      include: { grants: true },
      orderBy: { createdAt: "desc" },
    }),
    db.a2AAgent.findMany({ where: { tenantId: gate.guard.tenantId }, orderBy: { createdAt: "desc" } }),
  ]);
  return ok({
    mcpServers: servers.map((s) => ({ ...s, createdAt: s.createdAt.toISOString(), updatedAt: s.updatedAt.toISOString() })),
    a2aAgents: agents.map((a) => ({ ...a, createdAt: a.createdAt.toISOString(), updatedAt: a.updatedAt.toISOString() })),
  });
}

const actionSchema = z.object({
  action: z.enum(["register-server", "grant-tool", "discover-tools", "invoke-tool", "register-agent", "discover-card", "submit-task"]),
  serverId: z.string().optional(),
  agentId: z.string().optional(),
  name: z.string().max(200).optional(),
  endpoint: z.string().url().optional(),
  cardUrl: z.string().url().optional(),
  authType: z.string().max(40).optional(),
  riskClass: z.string().max(40).optional(),
  agent: z.string().max(20).optional(),
  tool: z.string().max(80).optional(),
  capability: z.string().max(80).optional(),
  arguments: z.record(z.string(), z.unknown()).optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
  authToken: z.string().max(500).optional(),
});

export async function POST(request: Request) {
  const gate = await requirePermission(request, "integrations.manage");
  if (!gate.ok) return gate.response;
  const parsedBody = await parseJsonBody(request, actionSchema);
  if (!parsedBody.ok) return parsedBody.response;
  const body = parsedBody.data;
  const tenantId = gate.guard.tenantId;
  const actorId = gate.guard.account.id;
  switch (body.action) {
    case "register-server": {
      if (!body.name || !body.endpoint) return ok({ error: "name and endpoint required" }, 400);
      return ok({ server: await registerMcpServer({ name: body.name, endpoint: body.endpoint, authType: body.authType, tenantId, riskClass: body.riskClass, actorId }) }, 201);
    }
    case "grant-tool": {
      if (!body.serverId || !body.agent || !body.tool) return ok({ error: "serverId, agent and tool required" }, 400);
      return ok({ grant: await grantMcpTool(body.serverId, body.agent, body.tool, actorId) }, 201);
    }
    case "discover-tools": {
      if (!body.serverId) return ok({ error: "serverId required" }, 400);
      return ok({ tools: await discoverMcpTools(body.serverId, body.authToken) });
    }
    case "invoke-tool": {
      if (!body.serverId || !body.agent || !body.tool) return ok({ error: "serverId, agent and tool required" }, 400);
      const { output } = await invokeMcpTool({
        serverId: body.serverId, tenantId, agent: body.agent, tool: body.tool,
        arguments: body.arguments ?? {}, authToken: body.authToken,
      });
      return ok({ output }, 201);
    }
    case "register-agent": {
      if (!body.name || !body.cardUrl) return ok({ error: "name and cardUrl required" }, 400);
      return ok({ agent: await registerA2AAgent({ name: body.name, cardUrl: body.cardUrl, tenantId, actorId }) }, 201);
    }
    case "discover-card": {
      if (!body.agentId) return ok({ error: "agentId required" }, 400);
      return ok({ card: await discoverAgentCard(body.agentId) });
    }
    case "submit-task": {
      if (!body.agentId || !body.capability) return ok({ error: "agentId and capability required" }, 400);
      return ok(await submitA2ATask({
        agentId: body.agentId, tenantId, actorId, capability: body.capability,
        payload: body.payload ?? {}, authToken: body.authToken,
      }), 201);
    }
  }
}
