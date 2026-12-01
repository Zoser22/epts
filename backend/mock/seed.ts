import { achievementPct, monthsEndingAt, reportId } from '../src/core/achievement';
import { hashSecret, normalizeCode } from '../src/core/auth';
import type { Platform } from '../src/core/ports';
import type { MemoryData } from '../src/infra/memoryStore';
import type { Kpi, PerformanceRecord } from '../src/core/types';

/** Demo credentials. Mock API only: they never exist in a real deployment. */
export const DEMO = {
  admin: { username: 'admin', password: 'EptsDemo!2026' },
  employees: [
    { employee_id: 'EMP-001', employee_name: 'Sara Ali', department: 'Cairo North', code: 'K7MQ-4TRX', active: true },
    { employee_id: 'EMP-002', employee_name: 'Omar Hassan', department: 'Cairo South', code: 'P3VW-8NHC', active: true },
    { employee_id: 'EMP-003', employee_name: 'Mona Adel', department: 'Alexandria', code: 'T9RD-2KXB', active: true },
    { employee_id: 'EMP-004', employee_name: 'Youssef Kamal', department: 'Giza', code: 'H4JP-6MZS', active: true },
    { employee_id: 'EMP-005', employee_name: 'Nour Ibrahim', department: 'Delta', code: 'W2FE-7QYA', active: true },
    { employee_id: 'EMP-006', employee_name: 'Karim Fathy', department: 'Upper Egypt', code: 'R5GC-3UVD', active: false },
  ],
  current: { month: 12, year: 2026 },
} as const;

/**
 * PLACEHOLDER KPIs for the demo and tests only. The real KPIs are not in code: the admin
 * enters them on the KPIs screen after deployment, and they are stored in the KPIs sheet.
 */
export const DEMO_KPIS: Kpi[] = [
  { kpi_id: 'K01', kpi_name: 'Doctors Visited', description: 'Unique doctors visited this month', target: 250, active_status: 'ACTIVE', sort_order: 1 },
  { kpi_id: 'K02', kpi_name: 'Pharmacies Visited', description: 'Pharmacies visited this month', target: 100, active_status: 'ACTIVE', sort_order: 2 },
  { kpi_id: 'K03', kpi_name: 'New Accounts', description: 'New accounts opened', target: 20, active_status: 'ACTIVE', sort_order: 3 },
  { kpi_id: 'K04', kpi_name: 'Follow-up Visits', description: 'Follow-up visits to existing accounts', target: 80, active_status: 'ACTIVE', sort_order: 4 },
];

/** Small deterministic generator so the demo data is the same on every start. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export function buildSeed(p: Platform): MemoryData {
  p.secrets(); // pepper must exist before hashing
  const rand = rng(42);
  const performance: PerformanceRecord[] = [];
  // Six closed months of history (Jun to Nov 2026), plus two submissions in the open month.
  const history = monthsEndingAt({ month: 11, year: 2026 }, 6);
  const skill = [0.95, 1.02, 0.88, 0.8, 1.08, 0.9];
  DEMO.employees.forEach((e, ei) => {
    const months = e.active ? history : history.slice(0, 3);
    for (const m of months) {
      if (e.employee_id === 'EMP-004' && m.month === 9) continue; // one missing month
      const date = new Date(Date.UTC(m.year, m.month - 1, 26, 9, 0, 0)).toISOString();
      for (const k of DEMO_KPIS) {
        const actual = Math.max(0, Math.round(k.target * (skill[ei] + (rand() - 0.5) * 0.35)));
        performance.push({
          report_id: reportId(e.employee_id, m, k.kpi_id),
          employee_id: e.employee_id,
          kpi_id: k.kpi_id,
          reporting_month: m.month,
          reporting_year: m.year,
          target: k.target,
          actual,
          achievement_percentage: achievementPct(actual, k.target),
          submission_date: date,
          updated_at: date,
        });
      }
    }
  });
  for (const id of ['EMP-002', 'EMP-003']) {
    const ei = DEMO.employees.findIndex((e) => e.employee_id === id);
    for (const k of DEMO_KPIS) {
      const actual = Math.round(k.target * (skill[ei] + (rand() - 0.5) * 0.3));
      performance.push({
        report_id: reportId(id, DEMO.current, k.kpi_id),
        employee_id: id,
        kpi_id: k.kpi_id,
        reporting_month: DEMO.current.month,
        reporting_year: DEMO.current.year,
        target: k.target,
        actual,
        achievement_percentage: achievementPct(actual, k.target),
        submission_date: '2026-12-01T08:00:00.000Z',
        updated_at: '2026-12-01T08:00:00.000Z',
      });
    }
  }

  return {
    employees: DEMO.employees.map((e) => ({
      employee_id: e.employee_id,
      employee_name: e.employee_name,
      department: e.department,
      active_status: e.active ? 'ACTIVE' : 'INACTIVE',
      access_code_hash: hashSecret(p, normalizeCode(e.code)),
    })),
    kpis: DEMO_KPIS,
    performance,
    settings: { current_reporting_month: DEMO.current.month, current_reporting_year: DEMO.current.year, reporting_period_status: 'OPEN' },
  };
}
