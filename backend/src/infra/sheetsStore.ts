/// <reference types="google-apps-script" />
import type { Store } from '../core/ports';
import type { EmployeeRecord, Kpi, MonthRef, PerformanceRecord, Settings } from '../core/types';
import { neutralizeFormula } from '../core/validation';

export const SHEETS = {
  Employees: ['employee_id', 'employee_name', 'access_code_hash', 'department', 'active_status'],
  KPIs: ['kpi_id', 'kpi_name', 'description', 'target', 'active_status', 'sort_order'],
  Performance: [
    'report_id',
    'employee_id',
    'kpi_id',
    'reporting_month',
    'reporting_year',
    'target',
    'actual',
    'achievement_percentage',
    'submission_date',
    'updated_at',
  ],
  Settings: ['current_reporting_month', 'current_reporting_year', 'reporting_period_status'],
} as const;

type SheetName = keyof typeof SHEETS;
type Row = Record<string, unknown>;

interface Table {
  sheet: GoogleAppsScript.Spreadsheet.Sheet;
  header: string[];
  rows: Row[];
}

const NUMERIC = new Set(['target', 'actual', 'achievement_percentage', 'reporting_month', 'reporting_year', 'sort_order', 'current_reporting_month', 'current_reporting_year']);

const cell = (v: unknown): unknown => (typeof v === 'string' ? neutralizeFormula(v) : v);
const asStr = (v: unknown): string => (v instanceof Date ? v.toISOString() : v === null || v === undefined ? '' : String(v));

/**
 * Google Sheets implementation of Store.
 * Columns are located by header name, so admins can reorder or add columns safely.
 * Each request reads a sheet at most once (memoised) and writes in batches.
 */
export class SheetsStore implements Store {
  private cache = new Map<SheetName, Table>();
  constructor(private ss: GoogleAppsScript.Spreadsheet.Spreadsheet) {}

  private table(name: SheetName): Table {
    const hit = this.cache.get(name);
    if (hit) return hit;
    const sheet = this.ss.getSheetByName(name);
    if (!sheet) throw new Error(`Missing sheet "${name}". Run setupSpreadsheet() once.`);
    const values = sheet.getDataRange().getValues();
    const header = (values[0] || []).map((h) => String(h).trim());
    for (const col of SHEETS[name]) {
      if (col !== 'sort_order' && !header.includes(col)) throw new Error(`Sheet "${name}" is missing column "${col}"`);
    }
    const rows = values.slice(1).filter((r) => r.some((c) => c !== '' && c !== null)).map((r) => {
      const o: Row = {};
      header.forEach((h, i) => {
        if (!h) return;
        const v = r[i];
        o[h] = NUMERIC.has(h) ? (v === '' ? 0 : Number(v)) : asStr(v);
      });
      return o;
    });
    const t = { sheet, header, rows };
    this.cache.set(name, t);
    return t;
  }

  private toValues(t: Table, o: Row): unknown[] {
    return t.header.map((h) => (h in o ? cell(o[h]) : ''));
  }

  /** Upsert by key column. Updates rows in place; appends new rows in one write. */
  private upsert(name: SheetName, key: string, items: Row[]): void {
    if (!items.length) return;
    const t = this.table(name);
    const index = new Map(t.rows.map((r, i) => [String(r[key]), i]));
    const appends: Row[] = [];
    for (const item of items) {
      const i = index.get(String(item[key]));
      if (i === undefined) {
        appends.push(item);
        index.set(String(item[key]), t.rows.length + appends.length - 1);
      } else {
        const merged = { ...t.rows[i], ...item };
        t.rows[i] = merged;
        t.sheet.getRange(i + 2, 1, 1, t.header.length).setValues([this.toValues(t, merged)]);
      }
    }
    if (appends.length) {
      const start = t.rows.length + 2;
      t.sheet.getRange(start, 1, appends.length, t.header.length).setValues(appends.map((a) => this.toValues(t, a)));
      t.rows.push(...appends);
    }
  }

  listEmployees(): EmployeeRecord[] {
    return this.table('Employees').rows.map((r) => ({
      employee_id: String(r.employee_id).trim().toUpperCase(),
      employee_name: String(r.employee_name),
      access_code_hash: String(r.access_code_hash),
      department: String(r.department ?? ''),
      active_status: String(r.active_status).toUpperCase() === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE',
    }));
  }
  getEmployee(id: string): EmployeeRecord | null {
    return this.listEmployees().find((e) => e.employee_id === id) ?? null;
  }
  saveEmployee(r: EmployeeRecord): void {
    this.upsert('Employees', 'employee_id', [r as unknown as Row]);
  }

  listKpis(): Kpi[] {
    return this.table('KPIs').rows.map((r, i) => ({
      kpi_id: String(r.kpi_id),
      kpi_name: String(r.kpi_name),
      description: String(r.description ?? ''),
      target: Number(r.target) || 0,
      active_status: String(r.active_status).toUpperCase() === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE',
      sort_order: r.sort_order === undefined ? i + 1 : Number(r.sort_order) || i + 1,
    }));
  }
  saveKpi(k: Kpi): void {
    this.upsert('KPIs', 'kpi_id', [k as unknown as Row]);
  }

  listPerformance(f?: { employee_id?: string; month?: MonthRef }): PerformanceRecord[] {
    return this.table('Performance')
      .rows.map((r) => ({
        report_id: String(r.report_id),
        employee_id: String(r.employee_id).toUpperCase(),
        kpi_id: String(r.kpi_id),
        reporting_month: Number(r.reporting_month),
        reporting_year: Number(r.reporting_year),
        target: Number(r.target),
        actual: Number(r.actual),
        achievement_percentage: Number(r.achievement_percentage),
        submission_date: String(r.submission_date),
        updated_at: String(r.updated_at),
      }))
      .filter(
        (r) =>
          (!f?.employee_id || r.employee_id === f.employee_id) &&
          (!f?.month || (r.reporting_month === f.month.month && r.reporting_year === f.month.year)),
      );
  }
  upsertPerformance(rows: PerformanceRecord[]): void {
    this.upsert('Performance', 'report_id', rows as unknown as Row[]);
  }

  getSettings(): Settings {
    const r = this.table('Settings').rows[0];
    const now = new Date();
    if (!r) return { current_reporting_month: now.getMonth() + 1, current_reporting_year: now.getFullYear(), reporting_period_status: 'OPEN' };
    return {
      current_reporting_month: Number(r.current_reporting_month),
      current_reporting_year: Number(r.current_reporting_year),
      reporting_period_status: String(r.reporting_period_status).toUpperCase() === 'CLOSED' ? 'CLOSED' : 'OPEN',
    };
  }
  saveSettings(s: Settings): void {
    const t = this.table('Settings');
    t.rows = [s as unknown as Row];
    t.sheet.getRange(2, 1, 1, t.header.length).setValues([this.toValues(t, s as unknown as Row)]);
  }
}
