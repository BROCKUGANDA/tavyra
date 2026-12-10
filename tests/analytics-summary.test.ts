import { describe, expect, it } from "vitest";
import { summarizeCases, summarizeResolutionMinutes, type SummaryCase } from "../src/lib/analytics-summary";

const t0 = new Date("2026-12-01T08:00:00.000Z");
const minutes = (n: number) => new Date(t0.getTime() + n * 60_000);

function makeCase(overrides: Partial<SummaryCase> = {}): SummaryCase {
  return {
    stage: "queued",
    priority: "routine",
    category: "Roads",
    createdAt: t0,
    executedAt: null,
    duplicateOfRef: null,
    ...overrides,
  };
}

describe("summarizeCases", () => {
  it("returns zeroed aggregates for an empty registry", () => {
    const summary = summarizeCases([], []);
    expect(summary.totals).toEqual({ cases: 0, resolved: 0, inFlight: 0, duplicatesFlagged: 0, verifiedResolutions: 0 });
    expect(summary.duplicateRate).toBe(0);
    expect(summary.medianIntakeToExecutionMinutes).toBeNull();
    expect(summary.byCategory).toEqual([]);
  });

  it("counts stages, priorities, categories and duplicates", () => {
    const summary = summarizeCases([
      makeCase({ stage: "resolved", priority: "critical", category: "Flooding" }),
      makeCase({ stage: "executed", priority: "critical", category: "Flooding", duplicateOfRef: "TAV-2026-0001" }),
      makeCase({ stage: "evidence-review", priority: "routine", category: "Roads" }),
    ], [{ caseId: "a", createdAt: minutes(90) }]);

    expect(summary.totals).toEqual({ cases: 3, resolved: 1, inFlight: 2, duplicatesFlagged: 1, verifiedResolutions: 1 });
    expect(summary.byStage).toEqual({ resolved: 1, executed: 1, "evidence-review": 1 });
    expect(summary.byPriority).toEqual({ critical: 2, routine: 1 });
    expect(summary.byCategory).toEqual([
      { category: "Flooding", count: 2 },
      { category: "Roads", count: 1 },
    ]);
    expect(summary.duplicateRate).toBeCloseTo(1 / 3, 3);
  });

  it("computes median intake->execution minutes (odd and even counts)", () => {
    const odd = summarizeCases([
      makeCase({ executedAt: minutes(30) }),
      makeCase({ executedAt: minutes(10) }),
      makeCase({ executedAt: minutes(20) }),
      makeCase({ stage: "queued" }),
    ], []);
    expect(odd.medianIntakeToExecutionMinutes).toBe(20);

    const even = summarizeCases([
      makeCase({ executedAt: minutes(10) }),
      makeCase({ executedAt: minutes(21) }),
    ], []);
    expect(even.medianIntakeToExecutionMinutes).toBe(15.5);
  });

  it("ignores negative timings instead of reporting nonsense medians", () => {
    const summary = summarizeCases([makeCase({ executedAt: new Date(t0.getTime() - 60_000) })], []);
    expect(summary.medianIntakeToExecutionMinutes).toBeNull();
  });
});

describe("summarizeResolutionMinutes", () => {
  it("joins resolution events to intake times by case id", () => {
    const created = new Map([["case-a", t0], ["case-b", t0]]);
    const median = summarizeResolutionMinutes(created, [
      { caseId: "case-a", createdAt: minutes(120) },
      { caseId: "case-b", createdAt: minutes(60) },
      { caseId: "unknown", createdAt: minutes(999) },
    ]);
    expect(median).toBe(90);
  });

  it("returns null when no events join", () => {
    expect(summarizeResolutionMinutes(new Map(), [{ caseId: "x", createdAt: t0 }])).toBeNull();
  });
});
