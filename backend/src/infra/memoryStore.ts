import type { Cache, Store } from '../core/ports';
import type { EmployeeRecord, Kpi, PerformanceRecord, Settings } from '../core/types';

export interface MemoryData {
  employees: EmployeeRecord[];
  kpis: Kpi[];
  performance: PerformanceRecord[];
  settings: Settings;
}

/** In-memory Store used by unit tests and the local mock API. Returns copies, like reading a sheet would. */
export class MemoryStore implements Store {
  data: MemoryData;
  constructor(data: MemoryData) {
    this.data = structuredClone(data);
  }
  listEmployees() {
    return structuredClone(this.data.employees);
  }
  getEmployee(id: string) {
    const e = this.data.employees.find((x) => x.employee_id === id);
    return e ? { ...e } : null;
  }
  saveEmployee(r: EmployeeRecord) {
    const i = this.data.employees.findIndex((x) => x.employee_id === r.employee_id);
    if (i >= 0) this.data.employees[i] = { ...r };
    else this.data.employees.push({ ...r });
  }
  listKpis() {
    return structuredClone(this.data.kpis);
  }
  saveKpi(k: Kpi) {
    const i = this.data.kpis.findIndex((x) => x.kpi_id === k.kpi_id);
    if (i >= 0) this.data.kpis[i] = { ...k };
    else this.data.kpis.push({ ...k });
  }
  listPerformance(f?: { employee_id?: string; month?: { month: number; year: number } }) {
    return structuredClone(
      this.data.performance.filter(
        (r) =>
          (!f?.employee_id || r.employee_id === f.employee_id) &&
          (!f?.month || (r.reporting_month === f.month.month && r.reporting_year === f.month.year)),
      ),
    );
  }
  upsertPerformance(rows: PerformanceRecord[]) {
    for (const r of rows) {
      const i = this.data.performance.findIndex((x) => x.report_id === r.report_id);
      if (i >= 0) this.data.performance[i] = { ...r };
      else this.data.performance.push({ ...r });
    }
  }
  getSettings() {
    return { ...this.data.settings };
  }
  saveSettings(s: Settings) {
    this.data.settings = { ...s };
  }
}

/** Cache with TTLs, driven by an injectable clock. */
export class MemoryCache implements Cache {
  private m = new Map<string, { v: string; exp: number }>();
  private clock: () => number;
  constructor(clock: () => number) {
    this.clock = clock;
  }
  get(k: string) {
    const e = this.m.get(k);
    if (!e) return null;
    if (e.exp <= this.clock()) {
      this.m.delete(k);
      return null;
    }
    return e.v;
  }
  put(k: string, v: string, ttl: number) {
    this.m.set(k, { v, exp: this.clock() + ttl * 1000 });
  }
  remove(k: string) {
    this.m.delete(k);
  }
  clear() {
    this.m.clear();
  }
}
