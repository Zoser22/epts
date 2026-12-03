import { DEFAULT_SETTINGS } from '../../../config/scoring';
import type { Store } from './ports';
import type { AppSettings } from './types';

const num = (v: string | undefined, d: string): number => {
  const n = Number(v ?? d);
  return Number.isFinite(n) ? n : Number(d);
};

export function loadSettings(store: Store): AppSettings {
  const raw: Record<string, string> = { ...DEFAULT_SETTINGS };
  for (const r of store.list('Settings')) raw[r.key] = String(r.value);
  return {
    overall_cap: num(raw.overall_cap, DEFAULT_SETTINGS.overall_cap),
    achieved_at: num(raw.achieved_at, DEFAULT_SETTINGS.achieved_at),
    on_track_at: num(raw.on_track_at, DEFAULT_SETTINGS.on_track_at),
    show_rank_to_employee: String(raw.show_rank_to_employee).toUpperCase() === 'YES',
    first_period: /^20\d\d-(0[1-9]|1[0-2])$/.test(raw.first_period) ? raw.first_period : DEFAULT_SETTINGS.first_period,
    utc_offset_hours: num(raw.utc_offset_hours, DEFAULT_SETTINGS.utc_offset_hours),
  };
}

export function settingRows(s: AppSettings): { key: string; value: string }[] {
  return [
    { key: 'overall_cap', value: String(s.overall_cap) },
    { key: 'achieved_at', value: String(s.achieved_at) },
    { key: 'on_track_at', value: String(s.on_track_at) },
    { key: 'show_rank_to_employee', value: s.show_rank_to_employee ? 'YES' : 'NO' },
    { key: 'first_period', value: s.first_period },
    { key: 'utc_offset_hours', value: String(s.utc_offset_hours) },
  ];
}

export const defaultSettingRows = (): { key: string; value: string }[] => Object.entries(DEFAULT_SETTINGS).map(([key, value]) => ({ key, value: String(value) }));
