import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import type { AgentId, StageId } from "./contracts";
import type { LlmProvider, LlmResult } from "./llm-provider";

/**
 * Agent run persistence (Phase 3, PRD §7).
 *
 * Every orchestrated case pipeline execution records an AgentRun plus one
 * AgentStep per stage. Recording is best-effort by design: intake must never
 * fail because telemetry failed — errors are logged with the error *name*
 * only (no payloads), matching the repo's existing logging discipline.
 * No chain-of-thought is stored; steps carry concise decision summaries.
 */

export interface RunContext {
  runId: string;
  workflowId: string;
  traceId: string;
  tenantId: string;
  caseId?: string;
  caseRef?: string;
  agent: AgentId;
}

export function newWorkflowContext(agent: AgentId, tenantId: string, caseId?: string, caseRef?: string): RunContext {
  return {
    runId: randomUUID(),
    workflowId: randomUUID(),
    traceId: randomUUID(),
    tenantId,
    caseId,
    caseRef,
    agent,
  };
}

export async function startRun(ctx: RunContext, provider: LlmProvider): Promise<void> {
  try {
    await db.agentRun.create({
      data: {
        id: ctx.runId,
        agent: ctx.agent,
        workflowId: ctx.workflowId,
        tenantId: ctx.tenantId,
        caseId: ctx.caseId ?? null,
        caseRef: ctx.caseRef ?? null,
        status: "RUNNING",
        provider: provider.id,
        model: provider.model,
        promptVersion: provider.promptVersion,
        startedAt: new Date(),
      },
    });
  } catch (error) {
    console.error("[agents] run start recording failed", { code: error instanceof Error ? error.name : "UnknownError" });
  }
}

export async function recordStep(
  ctx: RunContext,
  stage: StageId,
  outcome: {
    status: "SUCCEEDED" | "FAILED" | "SKIPPED" | "AWAITING_APPROVAL";
    summary?: string;
    confidence?: number;
    abstained?: boolean;
    errorDetail?: string;
    llm?: LlmResult;
  },
): Promise<void> {
  try {
    await db.agentStep.upsert({
      where: { runId_stage: { runId: ctx.runId, stage } },
      create: {
        runId: ctx.runId,
        agent: ctx.agent,
        stage,
        status: outcome.status,
        summary: outcome.summary?.slice(0, 1000) ?? null,
        confidence: outcome.confidence ?? null,
        abstained: outcome.abstained ?? false,
        attempts: 1,
        traceId: ctx.traceId,
        errorDetail: outcome.errorDetail?.slice(0, 500) ?? null,
        startedAt: new Date(),
        completedAt: new Date(),
      },
      update: {
        status: outcome.status,
        summary: outcome.summary?.slice(0, 1000) ?? null,
        confidence: outcome.confidence ?? null,
        abstained: outcome.abstained ?? false,
        attempts: { increment: 1 },
        completedAt: new Date(),
      },
    });
    if (outcome.llm) {
      await db.agentRun.update({
        where: { id: ctx.runId },
        data: {
          provider: outcome.llm.provider,
          model: outcome.llm.model,
          promptVersion: outcome.llm.promptVersion,
          inputTokens: { increment: outcome.llm.usage.inputTokens },
          outputTokens: { increment: outcome.llm.usage.outputTokens },
        },
      });
    }
  } catch (error) {
    console.error("[agents] step recording failed", { code: error instanceof Error ? error.name : "UnknownError" });
  }
}

export async function finishRun(
  ctx: RunContext,
  outcome: { status: "SUCCEEDED" | "FAILED" | "AWAITING_APPROVAL" | "CANCELLED"; errorDetail?: string },
): Promise<void> {
  try {
    await db.agentRun.update({
      where: { id: ctx.runId },
      data: {
        status: outcome.status,
        approvalStatus: outcome.status === "AWAITING_APPROVAL" ? "PENDING" : undefined,
        errorDetail: outcome.errorDetail?.slice(0, 500) ?? null,
        completedAt: new Date(),
      },
    });
  } catch (error) {
    console.error("[agents] run finish recording failed", { code: error instanceof Error ? error.name : "UnknownError" });
  }
}

/** Persist a resume checkpoint (typed stage output snapshot; no secrets). */
export async function recordCheckpoint(ctx: RunContext, stage: StageId, state: unknown): Promise<void> {
  try {
    await db.agentCheckpoint.create({
      data: { runId: ctx.runId, stage, stateJson: JSON.stringify(state ?? {}) },
    });
  } catch (error) {
    console.error("[agents] checkpoint recording failed", { code: error instanceof Error ? error.name : "UnknownError" });
  }
}
