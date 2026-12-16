import { DEFAULT_TENANT_ID, withTenant } from "@/lib/db";
import { ok, requirePermission } from "@/lib/integrations/guard";
import { buildLiveRelayDataset, type GeoCaseRow } from "@/lib/relay-dataset";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Live Living Relay dataset — only cases that carry structured geocode
 * coordinates. Empty when no case has been geocoded; the UI then falls back
 * to the clearly labelled synthetic demo dataset rather than fabricating data.
 */
export async function GET(request: Request) {
  const gate = await requirePermission(request, "relay.view");
  if (!gate.ok) return gate.response;

  const rows = await withTenant(DEFAULT_TENANT_ID, (tx) =>
    tx.case.findMany({
      where: {
        tenantId: DEFAULT_TENANT_ID,
        latitude: { not: null },
        longitude: { not: null },
      },
      select: {
        id: true,
        ref: true,
        title: true,
        category: true,
        stage: true,
        priority: true,
        riskScore: true,
        latitude: true,
        longitude: true,
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
  );

  const cases: GeoCaseRow[] = [];
  for (const row of rows) {
    if (row.latitude !== null && row.longitude !== null) {
      cases.push({ ...row, latitude: row.latitude, longitude: row.longitude });
    }
  }

  return ok({ ...buildLiveRelayDataset(cases) });
}
