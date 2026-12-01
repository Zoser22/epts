import type { KpiResult, MonthRef, PerformanceStatus } from './types';

/** Status thresholds, in percent. Change them here and both apps follow. */
export const THRESHOLDS = {
  achieved: 100,
  onTrack: 80,
} as const;

export const round1 = (n: number): number => Math.round(n * 10) / 10;

/**
 * Achievement % = actual / target * 100, rounded to one decimal.
 * Not capped at 100. A target of 0 (or less) returns 0 instead of dividing by zero.
 */
export function achievementPct(actual: number, target: number): number {
  if (!Number.isFinite(actual) || !Number.isFinite(target) || target <= 0) return 0;
  return round1((actual / target) * 100);
}

export function statusFor(pct: number | null): PerformanceStatus {
  if (pct === null) return 'NOT_SUBMITTED';
  if (pct >= THRESHOLDS.achieved) return 'ACHIEVED';
  if (pct >= THRESHOLDS.onTrack) return 'ON_TRACK';
  return 'BELOW_TARGET';
}

/** Overall achievement = simple average of the KPI percentages that have data. */
export function overallPct(kpis: Pick<KpiResult, 'achievement'>[]): number | null {
  const values = kpis.map((k) => k.achievement).filter((v): v is number => v !== null);
  if (values.length === 0) return null;
  return round1(values.reduce((a, b) => a + b, 0) / values.length);
}

export function average(values: (number | null)[]): number | null {
  const v = values.filter((x): x is number => x !== null);
  return v.length ? round1(v.reduce((a, b) => a + b, 0) / v.length) : null;
}

export const monthKey = (m: MonthRef): number => m.year * 12 + (m.month - 1);
export const fromMonthKey = (k: number): MonthRef => ({ year: Math.floor(k / 12), month: (k % 12) + 1 });
export const sameMonth = (a: MonthRef, b: MonthRef): boolean => a.month === b.month && a.year === b.year;

/** The `count` months ending at `end`, oldest first. */
export function monthsEndingAt(end: MonthRef, count: number): MonthRef[] {
  const k = monthKey(end);
  return Array.from({ length: count }, (_, i) => fromMonthKey(k - (count - 1 - i)));
}

export const reportId = (employeeId: string, m: MonthRef, kpiId: string): string =>
  `${employeeId}|${m.year}-${String(m.month).padStart(2, '0')}|${kpiId}`;
