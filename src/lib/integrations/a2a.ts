import { z } from "zod";
import { db } from "@/lib/db";
import { publishEvent } from "./events";
import { safeFetch, readCappedText } from "./http-client";

/**
 * TAVYRA Integration Fabric — A2A remote-agent registry.
 *
 * Agent Card discovery, capability-gated task submission and validated
 * results. A remote agent receives only the task payload plus explicitly
 * authorized references; its output is schema-checked before it can
 * become an authoritative TAVYRA record.
 */

const agentCardSchema = z.object({
  name: z.string().min(1).max(200),
  url: z.string().url(),
  capabilities: z.array(z.string()).default([]),
  authentication: z.object({ schemes: z.array(z.string()).default([]) }).optional().default({ schemes: [] }),
});

const taskResultSchema = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.number()]),
  result: z.unknown().optional(),
  error: z.object({ code: z.number(), message: z.string() }).optional(),
});

export async function registerA2AAgent(input: {
  name: string;
  cardUrl: string;
  tenantId?: string;
  actorId: string;
}) {
  const tenantId = input.tenantId ?? "tavyra-default";
  const row = await db.a2AAgent.upsert({
    where: { tenantId_cardUrl: { tenantId, cardUrl: input.cardUrl } },
    create: { name: input.name.slice(0, 200), cardUrl: input.cardUrl, tenantId, status: "CONFIGURING" },
    update: { name: input.name.slice(0, 200) },
  });
  await db.integrationAudit.create({
    data: { tenantId, actor: input.actorId, action: "a2a.registered", target: row.id, detail: input.cardUrl },
  });
  return row;
}

/** Fetch + validate a remote Agent Card. Never trust an unvalidated card. */
export async function discoverAgentCard(agentId: string) {
  const agent = await db.a2AAgent.findUnique({ where: { id: agentId } });
  if (!agent) throw new Error("A2A agent not found");
  const cardUrl = new URL(agent.cardUrl);
  const response = await safeFetch(cardUrl.toString(), {
    headers: { "user-agent": "Tavyra-Integration-Fabric/1.0" },
    timeoutMs: 12_000,
    allowHosts: [cardUrl.hostname.toLowerCase()],
    allowedContentTypes: ["application/json"],
  });
  const card = agentCardSchema.parse(JSON.parse(await readCappedText(response)));
  await db.a2AAgent.update({ where: { id: agentId }, data: { status: "CONNECTED" } });
  await publishEvent({
    eventType: "integration.health_changed",
    source: "tavyra.integrations.a2a",
    tenantId: agent.tenantId,
    subject: `a2a:${agentId}`,
    actor: { type: "system", id: "fabric" },
    data: { ok: true, capabilities: card.capabilities.slice(0, 20) },
  });
  return card;
}

export interface A2ATaskInput {
  agentId: string;
  tenantId: string;
  actorId: string;
  capability: string;
  /** Minimal task payload — only explicitly authorized references. */
  payload: Record<string, unknown>;
  authToken?: string;
}

/** Submit a task to a remote agent; result is validated, not trusted. */
export async function submitA2ATask(input: A2ATaskInput): Promise<{ taskId: string; result: unknown }> {
  const agent = await db.a2AAgent.findUnique({ where: { id: input.agentId } });
  if (!agent || agent.tenantId !== input.tenantId) throw new Error("A2A agent not found");
  if (agent.status === "SUSPENDED") throw new Error("A2A agent is suspended");
  const taskId = `tavyra-a2a-${Date.now()}`;
  const body = JSON.stringify({
    jsonrpc: "2.0",
    id: taskId,
    method: "message/send",
    params: { capability: input.capability, payload: input.payload },
  });
  const endpoint = new URL(agent.cardUrl);
  const target = `${endpoint.protocol}//${endpoint.host}/tasks`;
  const response = await safeFetch(target, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(input.authToken ? { authorization: `Bearer ${input.authToken}` } : {}),
      "user-agent": "Tavyra-Integration-Fabric/1.0",
    },
    body,
    timeoutMs: 20_000,
    allowHosts: [endpoint.hostname.toLowerCase()],
    allowedContentTypes: ["application/json"],
  });
  const parsed = taskResultSchema.parse(JSON.parse(await readCappedText(response)));
  if (parsed.error) {
    await publishEvent({
      eventType: "agent.run_failed",
      source: "tavyra.integrations.a2a",
      tenantId: input.tenantId,
      subject: `a2a:${input.agentId}`,
      actor: { type: "agent", id: "ATLAS" },
      data: { taskId, code: parsed.error.code, message: parsed.error.message.slice(0, 200) },
    });
    throw new Error(`Remote agent error ${parsed.error.code}: ${parsed.error.message.slice(0, 200)}`);
  }
  await publishEvent({
    eventType: "agent.run_completed",
    source: "tavyra.integrations.a2a",
    tenantId: input.tenantId,
    subject: `a2a:${input.agentId}`,
    actor: { type: "agent", id: "ATLAS" },
    data: { taskId, capability: input.capability },
  });
  // NOTE: callers must still run schema validation + policy evaluation +
  // evidence assessment before promoting `result` to a TAVYRA record.
  return { taskId, result: parsed.result ?? null };
}
