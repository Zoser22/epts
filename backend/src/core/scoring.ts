import type { AppSettings, InputType, PerformanceStatus, QuestionRecord, ScoringType } from './types';

export const round1 = (n: number): number => Math.round(n * 10) / 10;

/** actual / target as a percentage. A target of 0 or less gives 0% instead of a division error. */
export function ratio(actual: number, target: number): number {
  return target > 0 ? round1((actual / target) * 100) : 0;
}

export interface Scored {
  /** Real percentage of the question. */
  pct: number;
  pct_a: number | null;
  pct_b: number | null;
  flag: 'DEFECT' | '';
}

interface Rule {
  input_type: InputType;
  scoring: ScoringType;
  target: number;
  target_b: number;
}

function apply(scoring: ScoringType, value: number, target: number): number {
  if (scoring === 'exact') return target > 0 ? round1(Math.max(0, 100 - (Math.abs(value - target) / target) * 100)) : 0;
  const r = ratio(value, target);
  return scoring === 'capped' ? Math.min(100, r) : r;
}

/**
 * Scores one question. For an "ab" question (Frequency) the two boxes are added together and
 * compared with the two targets added together, while each box also gets its own percentage.
 */
export function scoreQuestion(rule: Rule, a: number, b: number): Scored {
  if (rule.input_type === 'ab') {
    return {
      pct: apply(rule.scoring, a + b, rule.target + rule.target_b),
      pct_a: ratio(a, rule.target),
      pct_b: ratio(b, rule.target_b),
      flag: rule.scoring === 'exact' && a + b !== rule.target + rule.target_b ? 'DEFECT' : '',
    };
  }
  return { pct: apply(rule.scoring, a, rule.target), pct_a: null, pct_b: null, flag: rule.scoring === 'exact' && a !== rule.target ? 'DEFECT' : '' };
}

/** What an individual question contributes to the overall average. */
export const countedPct = (pct: number, cap: number): number => Math.min(pct, cap);

/** Weighted average of the counted percentages. Null when nothing can be averaged. */
export function overallPct(items: { pct: number; weight: number }[], cap: number): number | null {
  const usable = items.filter((i) => i.weight > 0);
  const w = usable.reduce((s, i) => s + i.weight, 0);
  if (!usable.length || w <= 0) return null;
  return round1(usable.reduce((s, i) => s + countedPct(i.pct, cap) * i.weight, 0) / w);
}

export function statusFor(overall: number | null, s: Pick<AppSettings, 'achieved_at' | 'on_track_at'>): PerformanceStatus {
  if (overall === null) return 'NOT_SUBMITTED';
  if (overall >= s.achieved_at) return 'ACHIEVED';
  if (overall >= s.on_track_at) return 'ON_TRACK';
  return 'BELOW_TARGET';
}

export const average = (values: (number | null)[]): number | null => {
  const v = values.filter((x): x is number => x !== null);
  return v.length ? round1(v.reduce((s, x) => s + x, 0) / v.length) : null;
};

/** Soft checks that warn but never block. Uses the fixed ids of the standard questions. */
export function softWarnings(values: Record<string, { a: number | null; b: number | null }>, ids: { total: string; doctors: string; coverage: string; pm: string; am: string }): string[] {
  const g = (id: string) => values[id]?.a ?? null;
  const out: string[] = [];
  const doctors = g(ids.doctors);
  const coverage = g(ids.coverage);
  if (doctors !== null && coverage !== null && coverage > doctors) out.push('Coverage is higher than Doctors in List.');
  const total = g(ids.total);
  const pm = g(ids.pm);
  const am = g(ids.am);
  if (total !== null && pm !== null && am !== null && pm + am !== total) out.push('AM Visits + PM Visits does not equal Total Visits.');
  return out;
}

export type { QuestionRecord };
