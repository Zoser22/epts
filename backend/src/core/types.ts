// Shared domain and API types. Imported by both the Apps Script backend and the web app.

export type Role = 'admin' | 'employee';
export type ActiveStatus = 'ACTIVE' | 'INACTIVE';
export type PeriodStatus = 'OPEN' | 'CLOSED';
export type PerformanceStatus = 'ACHIEVED' | 'ON_TRACK' | 'BELOW_TARGET' | 'NOT_SUBMITTED';

/** Row of the Employees sheet. */
export interface EmployeeRecord {
  employee_id: string;
  employee_name: string;
  access_code_hash: string;
  department: string;
  active_status: ActiveStatus;
}

/** Employee as returned to the admin UI (never includes the hash). */
export type Employee = Omit<EmployeeRecord, 'access_code_hash'>;

/** Row of the KPIs sheet. */
export interface Kpi {
  kpi_id: string;
  kpi_name: string;
  description: string;
  target: number;
  active_status: ActiveStatus;
  sort_order: number;
}

/** Row of the Performance sheet. One row per employee, KPI and month. */
export interface PerformanceRecord {
  report_id: string;
  employee_id: string;
  kpi_id: string;
  reporting_month: number;
  reporting_year: number;
  target: number;
  actual: number;
  achievement_percentage: number;
  submission_date: string;
  updated_at: string;
}

/** The single row of the Settings sheet. */
export interface Settings {
  current_reporting_month: number;
  current_reporting_year: number;
  reporting_period_status: PeriodStatus;
}

export interface MonthRef {
  month: number;
  year: number;
}

export interface KpiResult {
  kpi_id: string;
  kpi_name: string;
  description: string;
  target: number;
  actual: number | null;
  achievement: number | null;
  status: PerformanceStatus;
}

export interface MonthReport extends MonthRef {
  employee_id: string;
  employee_name: string;
  submitted: boolean;
  submission_date: string | null;
  updated_at: string | null;
  overall: number | null;
  status: PerformanceStatus;
  kpis: KpiResult[];
  /** True only for the employee's own report in the current, open month. */
  editable: boolean;
}

export interface TrendPoint extends MonthRef {
  overall: number | null;
}

export interface SessionInfo {
  role: Role;
  name: string;
  employee_id: string | null;
  department: string | null;
  period: Settings;
}

export interface LoginResult extends SessionInfo {
  token: string;
}

export interface DashboardData {
  report: MonthReport;
  trend: TrendPoint[];
  period: Settings;
}

export interface HistoryData {
  report: MonthReport;
  previous: MonthReport | null;
}

export interface TeamRow {
  employee_id: string;
  employee_name: string;
  department: string;
  active_status: ActiveStatus;
  submitted: boolean;
  overall: number | null;
  status: PerformanceStatus;
  updated_at: string | null;
}

export interface KpiAverage {
  kpi_id: string;
  kpi_name: string;
  target: number;
  average_achievement: number | null;
  total_actual: number;
}

export interface TeamOverview extends MonthRef {
  total_employees: number;
  submitted: number;
  missing: number;
  average_achievement: number | null;
  rows: TeamRow[];
  kpi_averages: KpiAverage[];
  period: Settings;
}

export interface TeamTrendPoint extends MonthRef {
  average: number | null;
  submitted: number;
}

export interface ExportRow {
  employee_id: string;
  employee_name: string;
  department: string;
  month: number;
  year: number;
  kpi_name: string;
  target: number;
  actual: number | null;
  achievement: number | null;
  status: PerformanceStatus;
  submission_date: string | null;
  updated_at: string | null;
}

export interface SaveEmployeeResult {
  employee: Employee;
  /** Only present when a new code was generated. Shown to the admin once. */
  access_code?: string;
}

export type ErrorCode =
  | 'BAD_REQUEST'
  | 'UNAUTHENTICATED'
  | 'INVALID_CREDENTIALS'
  | 'FORBIDDEN'
  | 'VALIDATION'
  | 'NOT_FOUND'
  | 'PERIOD_CLOSED'
  | 'RATE_LIMITED'
  | 'CONFLICT'
  | 'INTERNAL';

export type ApiResponse<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ErrorCode; message: string; fields?: Record<string, string> } };

/** Request and response shapes for every action. Keeps the client and server in step. */
export interface ApiActions {
  login: {
    req: { kind: 'employee'; employeeId: string; accessCode: string } | { kind: 'admin'; username: string; password: string };
    res: LoginResult;
  };
  logout: { req: Record<string, never>; res: { done: true } };
  getSession: { req: Record<string, never>; res: SessionInfo };
  getMyDashboard: { req: Record<string, never>; res: DashboardData };
  submitMyReport: { req: { actuals: Record<string, number> }; res: MonthReport };
  getMyHistory: { req: MonthRef; res: HistoryData };
  listMyMonths: { req: Record<string, never>; res: MonthRef[] };
  getTeamOverview: { req: MonthRef; res: TeamOverview };
  getEmployeeDashboard: { req: { employeeId: string; month?: number; year?: number }; res: HistoryData & { trend: TrendPoint[]; months: MonthRef[] } };
  compareEmployees: { req: { employeeIds: string[]; month: number; year: number }; res: MonthReport[] };
  compareMonths: { req: { employeeId: string; count: number }; res: MonthReport[] };
  getTeamTrend: { req: { count: number; month?: number; year?: number }; res: TeamTrendPoint[] };
  exportReport: { req: MonthRef; res: ExportRow[] };
  listKpis: { req: Record<string, never>; res: Kpi[] };
  saveKpi: { req: { kpi: Partial<Kpi> & Pick<Kpi, 'kpi_name' | 'target'> }; res: Kpi };
  listEmployees: { req: Record<string, never>; res: Employee[] };
  saveEmployee: { req: { employee: Employee; isNew: boolean }; res: SaveEmployeeResult };
  resetAccessCode: { req: { employeeId: string }; res: { access_code: string } };
  getPeriod: { req: Record<string, never>; res: Settings };
  setReportingPeriod: { req: { month: number; year: number; status: PeriodStatus }; res: Settings };
}

export type ActionName = keyof ApiActions;
