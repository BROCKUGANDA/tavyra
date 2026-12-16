import { describe, expect, it } from "vitest";
import { analyticsToCsv, summarizeAdvanced, type AdvancedCase } from "../src/lib/analytics-advanced";

const now = new Date("2026-12-16T12:00:00.000Z");
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000);

function makeCase(overrides: Partial<AdvancedCase> = {}): AdvancedCase {
  return {
    id: "case",
    stage: "evidence-review",
    priority: "routine",
    category: "Flooding",
    createdAt: hoursAgo(2),
    executedAt: null,
    dueAt: new Date(now.getTime() + 6 * 3_600_000),
    archivedAt: null,
    escalatedAt: null,
    reopenedCount: 0,
    assignedToId: null,
    assignedTeam: null,
    language: "en",
    sentiment: "concerned",
    duplicateOfRef: null,
    resolutionOutcome: null,
    tags: [],
    ...overrides,
  };
}

describe("advanced analytics summary", () => {
  it("computes totals, SLA states, aging and distributions", () => {
    const summary = summarizeAdvanced([
      makeCase({ id: "a", stage: "resolved", priority: "critical", dueAt: hoursAgo(1), executedAt: hoursAgo(2), resolutionOutcome: "resolved_verified", tags: [{ tag: "drainage" }] }),
      makeCase({ id: "b", dueAt: hoursAgo(1), assignedToId: "acc-david", language: "fr", sentiment: "distressed", duplicateOfRef: "TAV-1", escalatedAt: hoursAgo(3) }),
      makeCase({ id: "c", dueAt: new Date(now.getTime() + 30 * 60_000), assignedTeam: "triage", createdAt: hoursAgo(30), reopenedCount: 1 }),
      makeCase({ id: "d", archivedAt: hoursAgo(1) }),
    ], [
      { caseId: "a", rating: 5, createdAt: hoursAgo(1) },
      { caseId: "a", rating: 3, createdAt: hoursAgo(1) },
    ], now);

    expect(summary.totals).toMatchObject({ cases: 4, open: 2, resolved: 1, archived: 1, escalated: 1, reopened: 1, duplicates: 1, unassigned: 0 });
    expect(summary.sla.met).toBe(1);
    expect(summary.sla.overdue).toBe(1);
    expect(summary.sla.due_soon).toBe(1);
    expect(summary.sla.complianceRate).toBe(1);
    expect(summary.feedback).toEqual({ count: 2, average: 4, distribution: { "5": 1, "3": 1 } });
    expect(summary.byLanguage).toEqual(expect.arrayContaining([{ language: "en", count: 3 }, { language: "fr", count: 1 }]));
    expect(summary.byTag).toEqual([{ tag: "drainage", count: 1 }]);
    expect(summary.byAssignee).toEqual(expect.arrayContaining([{ assignee: "acc-david", count: 1 }, { assignee: "team:triage", count: 1 }]));
    expect(summary.aging).toEqual([{ label: "0–1 day", count: 1 }, { label: "1–3 days", count: 1 }, { label: "3–7 days", count: 0 }, { label: "7+ days", count: 0 }]);
    expect(summary.daily).toHaveLength(14);
    expect(summary.priorityMatrix.find((row) => row.category === "Flooding")).toMatchObject({ routine: 3, critical: 1 });
    expect(summary.resolutionOutcomes).toEqual([{ outcome: "resolved_verified", count: 1 }]);
  });

  it("returns null compliance/average when empty", () => {
    const summary = summarizeAdvanced([], [], now);
    expect(summary.sla.complianceRate).toBeNull();
    expect(summary.feedback.average).toBeNull();
    expect(summary.totals.cases).toBe(0);
  });

  it("exports stable CSV sections", () => {
    const csv = analyticsToCsv(summarizeAdvanced([makeCase()], [], now));
    expect(csv).toContain("section,key,value");
    expect(csv).toContain("total,cases,1");
    expect(csv).toContain("sla,overdue,0");
    expect(csv).toContain("category,Flooding,1");
  });
});
