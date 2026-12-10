import { z } from "zod";
import { db } from "@/lib/db";
import { toCanonical } from "@/lib/integrations/canonical";
import { ok, parseJsonBody, requirePermission } from "@/lib/integrations/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const gate = await requirePermission(request, "integrations.view");
  if (!gate.ok) return gate.response;
  const profiles = await db.mappingProfile.findMany({
    where: { tenantId: gate.guard.tenantId },
    orderBy: { updatedAt: "desc" },
  });
  return ok({
    profiles: profiles.map((p) => ({ ...p, createdAt: p.createdAt.toISOString(), updatedAt: p.updatedAt.toISOString() })),
  });
}

const ruleSchema = z.object({
  externalField: z.string().min(1),
  canonicalField: z.string().min(1),
  transform: z.enum(["direct", "uppercase", "lowercase", "status", "date"]).default("direct"),
});

const saveSchema = z.object({
  connectorId: z.string().min(1),
  name: z.string().min(1).max(120),
  version: z.string().regex(/^\d+\.\d+\.\d+$/).default("1.0.0"),
  rules: z.array(ruleSchema).default([]),
});

const testSchema = z.object({
  kind: z.string().min(1),
  record: z.record(z.string(), z.unknown()),
  tenantId: z.string().optional(),
});

/** Save a mapping profile, or dry-run one sample record through the canonical schema. */
export async function POST(request: Request) {
  const gate = await requirePermission(request, "integrations.manage");
  if (!gate.ok) return gate.response;
  const url = new URL(request.url);
  if (url.searchParams.get("action") === "test") {
    const parsedTest = await parseJsonBody(request, testSchema);
    if (!parsedTest.ok) return parsedTest.response;
    const body = parsedTest.data;
    try {
      const canonical = toCanonical(body.kind, body.record);
      return ok({ valid: true, canonical });
    } catch (error) {
      return ok({ valid: false, error: error instanceof Error ? error.message.slice(0, 300) : "mapping failed" });
    }
  }
  const parsedBody = await parseJsonBody(request, saveSchema);
  if (!parsedBody.ok) return parsedBody.response;
  const body = parsedBody.data;
  const profile = await db.mappingProfile.create({
    data: {
      connectorId: body.connectorId,
      tenantId: gate.guard.tenantId,
      name: body.name,
      version: body.version,
      rulesJson: JSON.stringify(body.rules),
      active: true,
    },
  });
  await db.integrationAudit.create({
    data: { tenantId: gate.guard.tenantId, actor: gate.guard.account.id, action: "mapping.saved", target: profile.id, detail: body.name },
  });
  return ok({ profile: { ...profile, createdAt: profile.createdAt.toISOString(), updatedAt: profile.updatedAt.toISOString() } }, 201);
}
