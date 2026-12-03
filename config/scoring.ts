/**
 * Scoring rules and system defaults. Everything here can also be changed at runtime by a Manager
 * (Settings screen); these values are used the first time the Sheet is created.
 */
export const DEFAULT_SETTINGS = {
  /** A question above this % counts as this % inside the overall average (its real % is still shown). */
  overall_cap: '120',
  /** Overall result thresholds. */
  achieved_at: '100',
  on_track_at: '80',
  /** Whether an employee sees their rank inside their own team. */
  show_rank_to_employee: 'YES',
  /** First month that can be evaluated (YYYY-MM). */
  first_period: '2026-11',
  /** Egypt local time offset from UTC, used to decide which month is "last month". */
  utc_offset_hours: '2',
} as const;

export const SCORING_TYPES = ['ratio', 'capped', 'exact'] as const;
