/**
 * TAVYRA advanced workspace analytics — DB-free aggregation for the
 * Relay Workspace dashboard and `/api/analytics/advanced`.
 */
import { agingBucket, computeSlaState, type SlaState } from "./relay-intel";

export interface AdvancedCase {
  id: string;
  stage: string;
  priority: string;
  category: string;
  createdAt: Date;
  executedAt: Date | null;
  dueAt: Date | null;
  archivedAt: Date | null;
  escalatedAt: Date | null;
  reopenedCount: number;
  assignedToId: string | null;
  assignedTeam: string | null;
  language: string | null;
  sentiment: string | null;
  duplicateOfRef: string | null;
  resolutionOutcome: string | null;
  tags?: Array<{ tag: string }>;
}

export interface FeedbackRef {
  caseId: string;
  rating: number;
  createdAt: Date;
}

function round(value: number, places = 2): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

function countBy(values: Array<string | null | undefined>): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const value of values) {
    if (!value) continue;
    counts[value] = (counts[value] ?? 0) + 1;
  }
  return counts;
}

function topEntries<T extends string>(counts: Record<string, number>, label: T, limit = 12): Array<Record<T, string> & { count: number }> {
  return Object.entries(counts)
    .map(([key, count]) => ({ [label]: key, count }) as Record<T, string> & { count: number })
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export interface AdvancedSummary {
  totals: {
    cases: number;
    open: number;
    resolved: number;
    archived: number;
    escalated: number;
    reopened: number;
    duplicates: number;
    unassigned: number;
  };
  byStage: Record<string, number>;
  byPriority: Record<string, number>;
  byCategory: Array<{ category: string; count: number }>;
  byTag: Array<{ tag: string; count: number }>;
  byLanguage: Array<{ language: string; count: number }>;
  bySentiment: Array<{ sentiment: string; count: number }>;
  byAssignee: Array<{ assignee: string; count: number }>;
  byTeam: Array<{ team: string; count: number }>;
  aging: Array<{ label: string; count: number }>;
  daily: Array<{ date: string; created: number; resolved: number }>;
  sla: Record<SlaState, number> & { complianceRate: number | null };
  feedback: { count: number; average: number | null; distribution: Record<string, number> };
  priorityMatrix: Array<{ category: string; routine: number; elevated: number; critical: number }>;
  resolutionOutcomes: Array<{ outcome: string; count: number }>;
}

export function summarizeAdvanced(
  cases: AdvancedCase[],
  feedback: FeedbackRef[],
  now: Date = new Date(),
): AdvancedSummary {
  const openCases = cases.filter((item) => item.stage !== "resolved" && !item.archivedAt);
  const resolved = cases.filter((item) => item.stage === "resolved").length;
  const archived = cases.filter((item) => item.archivedAt).length;

  const sla: Record<SlaState, number> & { complianceRate: number | null } = {
    on_track: 0,
    due_soon: 0,
    overdue: 0,
    met: 0,
    breached: 0,
    complianceRate: null,
  };
  for (const item of cases) {
    if (item.archivedAt) continue;
    const state = computeSlaState(
      { stage: item.stage, dueAt: item.dueAt, executedAt: item.executedAt, archivedAt: item.archivedAt },
      now,
    ).state;
    sla[state] += 1;
  }
  const completedSla = sla.met + sla.breached;
  sla.complianceRate = completedSla === 0 ? null : round(sla.met / completedSla, 4);

  const agingMap = new Map<string, number>();
  for (const item of openCases) {
    const bucket = agingBucket(item.createdAt, now);
    agingMap.set(bucket, (agingMap.get(bucket) ?? 0) + 1);
  }
  const agingOrder = ["0–1 day", "1–3 days", "3–7 days", "7+ days"];
  const aging = agingOrder.map((label) => ({ label, count: agingMap.get(label) ?? 0 }));

  const dailyMap = new Map<string, { date: string; created: number; resolved: number }>();
  for (let offset = 13; offset >= 0; offset -= 1) {
    const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - offset));
    const date = day.toISOString().slice(0, 10);
    dailyMap.set(date, { date, created: 0, resolved: 0 });
  }
  for (const item of cases) {
    const createdKey = new Date(item.createdAt).toISOString().slice(0, 10);
    const createdBucket = dailyMap.get(createdKey);
    if (createdBucket) createdBucket.created += 1;
    if (item.stage === "resolved" && item.executedAt) {
      const resolvedKey = new Date(item.executedAt).toISOString().slice(0, 10);
      const resolvedBucket = dailyMap.get(resolvedKey);
      if (resolvedBucket) resolvedBucket.resolved += 1;
    }
  }

  const matrixMap = new Map<string, { category: string; routine: number; elevated: number; critical: number }>();
  for (const item of cases) {
    const row = matrixMap.get(item.category) ?? { category: item.category, routine: 0, elevated: 0, critical: 0 };
    if (item.priority === "critical") row.critical += 1;
    else if (item.priority === "elevated") row.elevated += 1;
    else row.routine += 1;
    matrixMap.set(item.category, row);
  }

  const feedbackCount = feedback.length;
  const feedbackAverage = feedbackCount
    ? round(feedback.reduce((sum, item) => sum + item.rating, 0) / feedbackCount, 2)
    : null;
  const feedbackDistribution: Record<string, number> = {};
  for (const item of feedback) {
    const key = String(Math.max(1, Math.min(5, Math.round(item.rating))));
    feedbackDistribution[key] = (feedbackDistribution[key] ?? 0) + 1;
  }

  return {
    totals: {
      cases: cases.length,
      open: openCases.length,
      resolved,
      archived,
      escalated: cases.filter((item) => item.escalatedAt).length,
      reopened: cases.reduce((sum, item) => sum + (item.reopenedCount || 0), 0),
      duplicates: cases.filter((item) => item.duplicateOfRef).length,
      unassigned: openCases.filter((item) => !item.assignedToId && !item.assignedTeam).length,
    },
    byStage: countBy(cases.map((item) => item.stage)),
    byPriority: countBy(cases.map((item) => item.priority)),
    byCategory: topEntries(countBy(cases.map((item) => item.category)), "category"),
    byTag: topEntries(countBy(cases.flatMap((item) => (item.tags ?? []).map((tag) => tag.tag))), "tag"),
    byLanguage: topEntries(countBy(cases.map((item) => item.language)), "language", 8),
    bySentiment: topEntries(countBy(cases.map((item) => item.sentiment)), "sentiment", 8),
    byAssignee: topEntries(countBy(cases.map((item) => item.assignedToId ?? (item.assignedTeam ? `team:${item.assignedTeam}` : null))), "assignee"),
    byTeam: topEntries(countBy(cases.map((item) => item.assignedTeam)), "team"),
    aging,
    daily: [...dailyMap.values()],
    sla,
    feedback: { count: feedbackCount, average: feedbackAverage, distribution: feedbackDistribution },
    priorityMatrix: [...matrixMap.values()].sort((a, b) => a.category.localeCompare(b.category)),
    resolutionOutcomes: topEntries(countBy(cases.map((item) => item.resolutionOutcome)), "outcome", 10),
  };
}

export function analyticsToCsv(summary: AdvancedSummary): string {
  const rows: string[][] = [
    ["section", "key", "value"],
    ["total", "cases", String(summary.totals.cases)],
    ["total", "open", String(summary.totals.open)],
    ["total", "resolved", String(summary.totals.resolved)],
    ["total", "archived", String(summary.totals.archived)],
    ["total", "escalated", String(summary.totals.escalated)],
    ["total", "reopened", String(summary.totals.reopened)],
    ["total", "duplicates", String(summary.totals.duplicates)],
    ["total", "unassigned", String(summary.totals.unassigned)],
    ["sla", "on_track", String(summary.sla.on_track)],
    ["sla", "due_soon", String(summary.sla.due_soon)],
    ["sla", "overdue", String(summary.sla.overdue)],
    ["sla", "met", String(summary.sla.met)],
    ["sla", "breached", String(summary.sla.breached)],
    ["sla", "complianceRate", summary.sla.complianceRate === null ? "" : String(summary.sla.complianceRate)],
    ["feedback", "count", String(summary.feedback.count)],
    ["feedback", "average", summary.feedback.average === null ? "" : String(summary.feedback.average)],
    ...Object.entries(summary.byStage).map(([key, value]) => ["stage", key, String(value)]),
    ...Object.entries(summary.byPriority).map(([key, value]) => ["priority", key, String(value)]),
    ...summary.byCategory.map((item) => ["category", item.category, String(item.count)]),
    ...summary.byTag.map((item) => ["tag", item.tag, String(item.count)]),
    ...summary.aging.map((item) => ["aging", item.label, String(item.count)]),
    ...summary.daily.map((item) => [`daily:${item.date}`, "created", String(item.created)]),
    ...summary.daily.map((item) => [`daily:${item.date}`, "resolved", String(item.resolved)]),
  ];
  return `${rows.map((row) => row.map((cell) => (/[",\r\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell)).join(",")).join("\n")}\n`;
}
