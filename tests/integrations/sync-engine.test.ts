import "../integrations/setup";
import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { backoffMs, getCursor, ingestExternal, reconcileStatuses, setCursor } from "@/lib/integrations/sync-engine";

describe("sync engine", () => {
  it("persists and advances cursors per stream", async () => {
    expect(await getCursor("c1", "t-sync", "orders")).toBeNull();
    await setCursor("c1", "t-sync", "orders", "2026-01-01T00:00:00Z");
    expect(await getCursor("c1", "t-sync", "orders")).toBe("2026-01-01T00:00:00Z");
    await setCursor("c1", "t-sync", "orders", "2026-02-01T00:00:00Z");
    expect(await getCursor("c1", "t-sync", "orders")).toBe("2026-02-01T00:00:00Z");
  });

  it("ingests each external record exactly once", async () => {
    let creates = 0;
    const input = { tenantId: "t-sync", provider: "itsm.test", externalType: "WorkOrder", externalId: "WO-9", tavyraType: "Case" };
    const first = await ingestExternal({ ...input, create: () => { creates += 1; return Promise.resolve({ tavyraId: "case-1" }); } });
    const second = await ingestExternal({ ...input, create: () => { creates += 1; return Promise.resolve({ tavyraId: "case-1" }); } });
    expect(first).toMatchObject({ tavyraId: "case-1", duplicate: false });
    expect(second).toMatchObject({ tavyraId: "case-1", duplicate: true });
    expect(creates).toBe(1);
  });

  it("claims a concurrent external record before running its creator twice", async () => {
    let creates = 0;
    const input = {
      tenantId: "t-sync-race", provider: "itsm.test", externalType: "WorkOrder",
      externalId: randomUUID(), tavyraType: "Case",
    };
    const create = async () => {
      creates += 1;
      await new Promise((resolve) => setTimeout(resolve, 10));
      return { tavyraId: "case-race" };
    };

    const [first, second] = await Promise.all([
      ingestExternal({ ...input, create }),
      ingestExternal({ ...input, create }),
    ]);
    expect(first.tavyraId).toBe(second.tavyraId);
    expect([first.duplicate, second.duplicate].sort()).toEqual([false, true]);
    expect(creates).toBe(1);
    expect(await db.externalIdMap.count({ where: input })).toBe(1);
  });

  it("retains the claim if an external create succeeds but its mapping cannot be saved", async () => {
    const input = {
      tenantId: "t-sync-uncertain", provider: "itsm.test", externalType: "WorkOrder",
      externalId: randomUUID(), tavyraType: "Case",
    };
    const create = vi.fn(async () => ({ tavyraId: "case-created-once" }));
    const persist = vi.spyOn(db.externalIdMap, "update").mockRejectedValueOnce(new Error("database unavailable"));

    try {
      await expect(ingestExternal({ ...input, create })).rejects.toThrow(/reconciliation is required/);
    } finally {
      persist.mockRestore();
    }
    await expect(ingestExternal({ ...input, create })).rejects.toThrow(/already in progress/);
    expect(create).toHaveBeenCalledTimes(1);
  }, 10_000);

  it("keeps tenants isolated in the cross-reference", async () => {
    const a = await ingestExternal({
      tenantId: "t-a", provider: "p", externalType: "WorkOrder", externalId: "WO-1", tavyraType: "Case",
      create: () => Promise.resolve({ tavyraId: "case-a" }),
    });
    const b = await ingestExternal({
      tenantId: "t-b", provider: "p", externalType: "WorkOrder", externalId: "WO-1", tavyraType: "Case",
      create: () => Promise.resolve({ tavyraId: "case-b" }),
    });
    expect(a.duplicate).toBe(false);
    expect(b.duplicate).toBe(false);
  });

  it("reports discrepancies while preserving both values", () => {
    const result = reconcileStatuses(
      [
        { externalId: "WO-1", externalStatus: "WORK_COMPLETED", tavyraStatus: "CONFIRMED" },
        { externalId: "WO-2", externalStatus: "OPEN", tavyraStatus: "CONFIRMED" },
      ],
      (external, tavyra) => external === "WORK_COMPLETED" ? tavyra === "CONFIRMED" : tavyra !== "CONFIRMED",
    );
    expect(result.checked).toBe(2);
    expect(result.discrepancies).toHaveLength(1);
    expect(result.discrepancies[0]).toContain("WO-2");
  });

  it("backs off exponentially within the cap", () => {
    expect(backoffMs(0, 1000)).toBeGreaterThanOrEqual(1000);
    expect(backoffMs(3, 1000)).toBeGreaterThanOrEqual(8000);
    expect(backoffMs(100, 1000)).toBeLessThanOrEqual(3_600_000);
  });
});
