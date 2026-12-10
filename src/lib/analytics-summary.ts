/**
 * Pure aggregation for the live registry summary API.
 *
 * Kept DB-free so the maths (medians, rates, distributions) is unit-testable
 * without a database. All inputs are structural subsets of Case/CaseEvent —
 * no personal data is involved at this layer.
 */

export interface SummaryCase {
  stage: string;
  priority: string;
  category: string;
  createdAt: Date;
  executedAt: Date | null;
  duplicateOfRef: string | null;
}

export interface ResolutionEventRef {
  caseId: string;
  createdAt: Date;
}

export interface CaseSummary {
  totals: {
    cases: number;
    resolved: number;
    inFlight: number;
    duplicatesFlagged: number;
    verifiedResolutions: number;
  };
  byStage: Record<string, number>;
  byPriority: Record<string, number>;
  byCategory: Array<{ category: string; count: number }>;
  duplicateRate: number;
  medianIntakeToExecutionMinutes: number | null;
  medianIntakeToResolutionMinutes: number | null;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const value = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  return Math.round((value / 60000) * 10) / 10;
}

function countBy(values: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const value of values) counts[value] = (counts[value] ?? 0) + 1;
  return counts;
}

export function summarizeCases(cases: SummaryCase[], resolutionEvents: ResolutionEventRef[]): CaseSummary {
  const resolved = cases.filter((c) => c.stage === "resolved").length;
  const duplicatesFlagged = cases.filter((c) => c.duplicateOfRef).length;

  const categoryCounts = countBy(cases.map((c) => c.category));
  const byCategory = Object.entries(categoryCounts)
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category))
    .slice(0, 10);

  const executionMinutes = cases
    .filter((c) => c.executedAt)
    .map((c) => (c.executedAt as Date).getTime() - c.createdAt.getTime())
    .filter((ms) => ms >= 0);

  return {
    totals: {
      cases: cases.length,
      resolved,
      inFlight: cases.length - resolved,
      duplicatesFlagged,
      verifiedResolutions: resolutionEvents.length,
    },
    byStage: countBy(cases.map((c) => c.stage)),
    byPriority: countBy(cases.map((c) => c.priority)),
    byCategory,
    duplicateRate: cases.length === 0 ? 0 : Math.round((duplicatesFlagged / cases.length) * 10000) / 10000,
    medianIntakeToExecutionMinutes: median(executionMinutes),
    medianIntakeToResolutionMinutes: null,
  };
}

/**
 * Median intake→resolution minutes, joined on case id. Split from
 * summarizeCases because SummaryCase is an aggregate-friendly projection
 * without ids; the route passes the id→createdAt index from the same rows.
 */
export function summarizeResolutionMinutes(
  createdAtById: ReadonlyMap<string, Date>,
  resolutionEvents: ResolutionEventRef[],
): number | null {
  const minutes = resolutionEvents
    .map((event) => {
      const createdAt = createdAtById.get(event.caseId);
      return createdAt ? event.createdAt.getTime() - createdAt.getTime() : -1;
    })
    .filter((ms) => ms >= 0);
  return median(minutes);
}
