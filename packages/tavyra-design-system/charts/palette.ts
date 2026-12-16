/** Chart palette helpers bound to the canonical chart tokens (8 series per theme). */
export const CHART_SERIES_VARS: readonly string[] = Array.from(
  { length: 8 },
  (_, i) => `--tvy-color-chart-series${i + 1}`,
);

export function chartVar(n: number): string {
  const index = ((n - 1) % 8 + 8) % 8 + 1;
  return `var(--tvy-color-chart-series${index})`;
}
