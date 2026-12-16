import { db } from "@/lib/db";
import { requirePermissionAccount } from "@/lib/relay-auth";
import { apiSuccess } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const gate = await requirePermissionAccount(request, "ops.view");
  if (!gate.ok) return gate.response;
  const now = new Date();
  const [
    totalCases,
    openCases,
    overdueCases,
    unassignedCases,
    resolvedCases,
    archivedCases,
    members,
    agentRuns,
    failedDeliveries,
    connectors,
  ] = await Promise.all([
    db.case.count(),
    db.case.count({ where: { archivedAt: null, stage: { not: "resolved" } } }),
    db.case.count({ where: { archivedAt: null, dueAt: { lt: now }, stage: { notIn: ["executed", "resolved"] } } }),
    db.case.count({ where: { archivedAt: null, stage: { not: "resolved" }, assignedToId: null, assignedTeam: null } }),
    db.case.count({ where: { stage: "resolved" } }),
    db.case.count({ where: { archivedAt: { not: null } } }),
    db.member.count(),
    db.agentRun.count(),
    db.webhookDelivery.count({ where: { direction: "outbound", status: { in: ["failed", "suspended"] } } }),
    db.integrationConnector.count(),
  ]);
  return apiSuccess({
    generatedAt: now.toISOString(),
    counts: {
      totalCases, openCases, overdueCases, unassignedCases, resolvedCases, archivedCases,
      members, agentRuns, failedDeliveries, connectors,
    },
    features: {
      emailConfigured: Boolean(process.env.RESEND_API_KEY),
      llmConfigured: Boolean(process.env.LLM_PROVIDER && process.env.LLM_PROVIDER !== "none"),
      geocodingEnabled: process.env.TAVYRA_GEOCODE_ENABLED === "true",
      demoOperatorLogin: process.env.NEXT_PUBLIC_DEMO_OPERATOR_ENABLED === "true",
      chainAnchoring: process.env.CHAIN_ANCHOR_ENABLED === "true",
    },
    backup: {
      provider: "Cloudflare R2",
      bucket: process.env.TAVYRA_BACKUP_BUCKET_LABEL ?? "tavyra-backups",
      schedule: "daily 02:25 UTC on Hetzner; local 14-day retention, R2 30-day retention",
    },
  });
}
