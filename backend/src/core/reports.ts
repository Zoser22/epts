import { achievementPct, monthKey, monthsEndingAt, overallPct, reportId, sameMonth, statusFor, average, fromMonthKey } from './achievement';
import { fail } from './errors';
import type { Ctx } from './ports';
import type {
  EmployeeRecord,
  Kpi,
  KpiResult,
  MonthRef,
  MonthReport,
  PerformanceRecord,
  Settings,
  TrendPoint,
  TeamOverview,
  TeamRow,
  KpiAverage,
  TeamTrendPoint,
  ExportRow,
} from './types';

export const currentMonth = (s: Settings): MonthRef => ({ month: s.current_reporting_month, year: s.current_reporting_year });

export const sortKpis = (kpis: Kpi[]): Kpi[] =>
  [...kpis].sort((a, b) => a.sort_order - b.sort_order || a.kpi_id.localeCompare(b.kpi_id));

const isOpenMonth = (s: Settings, m: MonthRef) => s.reporting_period_status === 'OPEN' && sameMonth(currentMonth(s), m);

/**
 * Builds one employee's report for one month.
 * - The current month lists every active KPI (with null actuals until submitted).
 * - Other months list exactly the KPIs that were saved, with the target saved at the time.
 */
export function buildReport(
  emp: Pick<EmployeeRecord, 'employee_id' | 'employee_name'>,
  m: MonthRef,
  rows: PerformanceRecord[],
  kpis: Kpi[],
  settings: Settings,
  forOwner: boolean,
): MonthReport {
  const mine = rows.filter((r) => r.employee_id === emp.employee_id && r.reporting_month === m.month && r.reporting_year === m.year);
  const byKpi = new Map(mine.map((r) => [r.kpi_id, r]));
  const kpiById = new Map(kpis.map((k) => [k.kpi_id, k]));
  const isCurrent = sameMonth(currentMonth(settings), m);

  const list: Kpi[] = isCurrent
    ? sortKpis(kpis.filter((k) => k.active_status === 'ACTIVE' || byKpi.has(k.kpi_id)))
    : sortKpis(mine.map((r) => kpiById.get(r.kpi_id) ?? { kpi_id: r.kpi_id, kpi_name: r.kpi_id, description: '', target: r.target, active_status: 'INACTIVE', sort_order: 999 }));

  const results: KpiResult[] = list.map((k) => {
    const r = byKpi.get(k.kpi_id);
    const achievement = r ? achievementPct(r.actual, r.target) : null;
    return {
      kpi_id: k.kpi_id,
      kpi_name: k.kpi_name,
      description: k.description,
      target: r ? r.target : k.target,
      actual: r ? r.actual : null,
      achievement,
      status: statusFor(achievement),
    };
  });

  const overall = overallPct(results);
  const submitted = mine.length > 0;
  const dates = mine.map((r) => r.submission_date).sort();
  const updates = mine.map((r) => r.updated_at).sort();
  return {
    ...m,
    employee_id: emp.employee_id,
    employee_name: emp.employee_name,
    submitted,
    submission_date: dates[0] ?? null,
    updated_at: updates[updates.length - 1] ?? null,
    overall,
    status: submitted ? statusFor(overall) : 'NOT_SUBMITTED',
    kpis: results,
    editable: forOwner && isOpenMonth(settings, m),
  };
}

export function trendFor(employeeId: string, rows: PerformanceRecord[], end: MonthRef, count: number): TrendPoint[] {
  return monthsEndingAt(end, count).map((m) => {
    const mine = rows.filter((r) => r.employee_id === employeeId && r.reporting_month === m.month && r.reporting_year === m.year);
    return { ...m, overall: overallPct(mine.map((r) => ({ achievement: achievementPct(r.actual, r.target) }))) };
  });
}

/** Months with saved data for an employee, newest first. */
export function monthsWithData(employeeId: string, rows: PerformanceRecord[]): MonthRef[] {
  const keys = new Set(rows.filter((r) => r.employee_id === employeeId).map((r) => monthKey({ month: r.reporting_month, year: r.reporting_year })));
  return [...keys].sort((a, b) => b - a).map(fromMonthKey);
}

/**
 * Saves an employee's actuals for the current open month.
 * Updates existing rows by report_id; never creates duplicates and never touches other months.
 */
export function submitReport(ctx: Ctx, emp: EmployeeRecord, actuals: Record<string, number>): MonthReport {
  return ctx.platform.withLock(() => {
    const settings = ctx.store.getSettings();
    if (settings.reporting_period_status !== 'OPEN') fail('PERIOD_CLOSED', 'The reporting period is closed');
    const m = currentMonth(settings);
    const kpis = ctx.store.listKpis();
    const active = kpis.filter((k) => k.active_status === 'ACTIVE');
    const activeIds = new Set(active.map((k) => k.kpi_id));

    const fields: Record<string, string> = {};
    for (const k of active) {
      const v = actuals[k.kpi_id];
      if (v === undefined || v === null) fields[k.kpi_id] = 'Required';
      else if (typeof v !== 'number' || !Number.isInteger(v)) fields[k.kpi_id] = 'Whole number required';
      else if (v < 0 || v > 1_000_000) fields[k.kpi_id] = 'Between 0 and 1,000,000';
    }
    for (const id of Object.keys(actuals)) if (!activeIds.has(id)) fields[id] = 'Unknown KPI';
    if (Object.keys(fields).length) fail('VALIDATION', 'Please check the highlighted values', fields);

    const now = ctx.platform.now().toISOString();
    const existing = new Map(ctx.store.listPerformance({ employee_id: emp.employee_id, month: m }).map((r) => [r.report_id, r]));
    const rows: PerformanceRecord[] = active.map((k) => {
      const id = reportId(emp.employee_id, m, k.kpi_id);
      const prev = existing.get(id);
      const actual = actuals[k.kpi_id];
      return {
        report_id: id,
        employee_id: emp.employee_id,
        kpi_id: k.kpi_id,
        reporting_month: m.month,
        reporting_year: m.year,
        target: k.target,
        actual,
        achievement_percentage: achievementPct(actual, k.target),
        submission_date: prev?.submission_date || now,
        updated_at: now,
      };
    });
    ctx.store.upsertPerformance(rows);
    const saved = ctx.store.listPerformance({ employee_id: emp.employee_id, month: m });
    return buildReport(emp, m, saved, kpis, settings, true);
  });
}

/** When the admin changes a KPI target while the month is open, current-month rows follow it. History is untouched. */
export function retargetOpenMonth(ctx: Ctx, kpi: Kpi): void {
  const settings = ctx.store.getSettings();
  if (settings.reporting_period_status !== 'OPEN') return;
  const m = currentMonth(settings);
  const rows = ctx.store.listPerformance({ month: m }).filter((r) => r.kpi_id === kpi.kpi_id && r.target !== kpi.target);
  if (!rows.length) return;
  const now = ctx.platform.now().toISOString();
  ctx.store.upsertPerformance(rows.map((r) => ({ ...r, target: kpi.target, achievement_percentage: achievementPct(r.actual, kpi.target), updated_at: now })));
}

/** Employees that count for a month: active ones, plus inactive ones who reported that month. */
function employeesForMonth(employees: EmployeeRecord[], rows: PerformanceRecord[]): EmployeeRecord[] {
  const reported = new Set(rows.map((r) => r.employee_id));
  return employees.filter((e) => e.active_status === 'ACTIVE' || reported.has(e.employee_id));
}

export function teamOverview(ctx: Ctx, m: MonthRef): TeamOverview {
  const settings = ctx.store.getSettings();
  const kpis = ctx.store.listKpis();
  const rows = ctx.store.listPerformance({ month: m });
  const employees = employeesForMonth(ctx.store.listEmployees(), rows);
  const reports = employees.map((e) => buildReport(e, m, rows, kpis, settings, false));
  const teamRows: TeamRow[] = employees.map((e, i) => ({
    employee_id: e.employee_id,
    employee_name: e.employee_name,
    department: e.department,
    active_status: e.active_status,
    submitted: reports[i].submitted,
    overall: reports[i].overall,
    status: reports[i].status,
    updated_at: reports[i].updated_at,
  }));
  const submitted = teamRows.filter((r) => r.submitted).length;

  const kpiIds = sameMonth(currentMonth(settings), m)
    ? sortKpis(kpis.filter((k) => k.active_status === 'ACTIVE' || rows.some((r) => r.kpi_id === k.kpi_id)))
    : sortKpis(kpis.filter((k) => rows.some((r) => r.kpi_id === k.kpi_id)));
  const kpi_averages: KpiAverage[] = kpiIds.map((k) => {
    const rs = rows.filter((r) => r.kpi_id === k.kpi_id);
    return {
      kpi_id: k.kpi_id,
      kpi_name: k.kpi_name,
      target: rs[0]?.target ?? k.target,
      average_achievement: average(rs.map((r) => achievementPct(r.actual, r.target))),
      total_actual: rs.reduce((a, r) => a + r.actual, 0),
    };
  });

  return {
    ...m,
    total_employees: employees.length,
    submitted,
    missing: employees.length - submitted,
    average_achievement: average(teamRows.filter((r) => r.submitted).map((r) => r.overall)),
    rows: teamRows.sort((a, b) => a.employee_name.localeCompare(b.employee_name)),
    kpi_averages,
    period: settings,
  };
}

export function teamTrend(ctx: Ctx, end: MonthRef, count: number): TeamTrendPoint[] {
  const all = ctx.store.listPerformance();
  return monthsEndingAt(end, count).map((m) => {
    const rows = all.filter((r) => r.reporting_month === m.month && r.reporting_year === m.year);
    const byEmp = new Map<string, number[]>();
    for (const r of rows) byEmp.set(r.employee_id, [...(byEmp.get(r.employee_id) ?? []), achievementPct(r.actual, r.target)]);
    const overalls = [...byEmp.values()].map((v) => overallPct(v.map((achievement) => ({ achievement }))));
    return { ...m, average: average(overalls), submitted: byEmp.size };
  });
}

export function exportRows(ctx: Ctx, m: MonthRef): ExportRow[] {
  const o = teamOverview(ctx, m);
  const settings = ctx.store.getSettings();
  const kpis = ctx.store.listKpis();
  const rows = ctx.store.listPerformance({ month: m });
  const out: ExportRow[] = [];
  for (const t of o.rows) {
    const rep = buildReport(t, m, rows, kpis, settings, false);
    for (const k of rep.kpis) {
      out.push({
        employee_id: t.employee_id,
        employee_name: t.employee_name,
        department: t.department,
        month: m.month,
        year: m.year,
        kpi_name: k.kpi_name,
        target: k.target,
        actual: k.actual,
        achievement: k.achievement,
        status: k.status,
        submission_date: rep.submission_date,
        updated_at: rep.updated_at,
      });
    }
  }
  return out;
}
