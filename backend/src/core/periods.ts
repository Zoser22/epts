import type { Platform, Store } from './ports';
import type { AppSettings, PeriodInfo, PeriodStatus } from './types';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const periodLabel = (id: string): string => `${MONTHS[Number(id.slice(5, 7)) - 1]} ${id.slice(0, 4)}`;

export function shiftPeriod(id: string, delta: number): string {
  const idx = Number(id.slice(0, 4)) * 12 + (Number(id.slice(5, 7)) - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`;
}

/**
 * The month being evaluated now: the month before the current calendar month, in Egypt time,
 * but never earlier than the first evaluated month. On 1 Jan the period is December.
 */
export function currentPeriodId(p: Platform, s: Pick<AppSettings, 'first_period' | 'utc_offset_hours'>): string {
  const local = new Date(p.now().getTime() + s.utc_offset_hours * 3_600_000);
  const thisMonth = `${local.getUTCFullYear()}-${String(local.getUTCMonth() + 1).padStart(2, '0')}`;
  const prev = shiftPeriod(thisMonth, -1);
  return prev < s.first_period ? s.first_period : prev;
}

/** Every month from the first one up to the current one, oldest first. */
export function periodIds(p: Platform, s: Pick<AppSettings, 'first_period' | 'utc_offset_hours'>): string[] {
  const out: string[] = [];
  const end = currentPeriodId(p, s);
  for (let id = s.first_period; id <= end; id = shiftPeriod(id, 1)) out.push(id);
  return out;
}

export function periodStatus(store: Store, id: string): PeriodStatus {
  return store.list('Periods').find((r) => r.period_id === id)?.status ?? 'OPEN';
}

export function periodInfo(store: Store, p: Platform, s: AppSettings, id: string): PeriodInfo {
  return { period_id: id, label: periodLabel(id), status: periodStatus(store, id), is_current: id === currentPeriodId(p, s) };
}

export function allPeriods(store: Store, p: Platform, s: AppSettings): PeriodInfo[] {
  const closed = new Map(store.list('Periods').map((r) => [r.period_id, r.status]));
  const cur = currentPeriodId(p, s);
  return periodIds(p, s).map((id) => ({ period_id: id, label: periodLabel(id), status: closed.get(id) ?? 'OPEN', is_current: id === cur }));
}
