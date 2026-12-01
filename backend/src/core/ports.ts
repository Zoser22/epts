import type { EmployeeRecord, Kpi, MonthRef, PerformanceRecord, Settings } from './types';

/** Data access. Implemented by Google Sheets in production and by memory in the mock API and tests. */
export interface Store {
  listEmployees(): EmployeeRecord[];
  getEmployee(employeeId: string): EmployeeRecord | null;
  saveEmployee(record: EmployeeRecord): void;
  listKpis(): Kpi[];
  saveKpi(kpi: Kpi): void;
  listPerformance(filter?: { employee_id?: string; month?: MonthRef }): PerformanceRecord[];
  /** Insert or update by report_id. Never creates two rows with the same report_id. */
  upsertPerformance(rows: PerformanceRecord[]): void;
  getSettings(): Settings;
  saveSettings(settings: Settings): void;
}

export interface Cache {
  get(key: string): string | null;
  put(key: string, value: string, ttlSeconds: number): void;
  remove(key: string): void;
}

export interface Secrets {
  pepper: string;
  adminUsername: string;
  adminPasswordHash: string;
}

/** Platform services. Implemented with Apps Script services in production and Node in the mock. */
export interface Platform {
  now(): Date;
  randomHex(bytes: number): string;
  sha256Hex(input: string): string;
  cache: Cache;
  secrets(): Secrets;
  withLock<T>(fn: () => T): T;
  /** Hash iterations for new hashes. Existing hashes carry their own count. */
  hashIterations: number;
}

export interface Ctx {
  store: Store;
  platform: Platform;
}
