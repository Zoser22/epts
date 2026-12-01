import { monthsEndingAt, sameMonth } from './achievement';
import {
  assertLoginAllowed,
  assertSessionRate,
  clearLoginFailures,
  constantTimeEqual,
  createSession,
  endSession,
  generateAccessCode,
  hashSecret,
  normalizeCode,
  readSession,
  recordLoginFailure,
  verifySecret,
  type Session,
} from './auth';
import { ApiError, fail } from './errors';
import type { Ctx } from './ports';
import {
  buildReport,
  currentMonth,
  exportRows,
  monthsWithData,
  retargetOpenMonth,
  sortKpis,
  submitReport,
  teamOverview,
  teamTrend,
  trendFor,
} from './reports';
import type { ActionName, ApiResponse, Employee, EmployeeRecord, Kpi, MonthRef, SessionInfo } from './types';
import { LIMITS, asObject, employeeId, int, monthRef, num, oneOf, str, normalizeEmployeeId, EMPLOYEE_ID_RE, type Obj } from './validation';

type Access = 'public' | 'any' | 'employee' | 'admin';
type Handler = (ctx: Ctx, payload: Obj, session: Session | null, token: unknown) => unknown;

const toEmployee = ({ access_code_hash: _h, ...e }: EmployeeRecord): Employee => e;

/** Loads the signed-in employee. Inactive or deleted employees lose access immediately. */
function me(ctx: Ctx, s: Session): EmployeeRecord {
  const emp = s.employee_id ? ctx.store.getEmployee(s.employee_id) : null;
  if (!emp || emp.active_status !== 'ACTIVE') fail('UNAUTHENTICATED', 'Your account is not active');
  return emp as EmployeeRecord;
}

function requireEmployee(ctx: Ctx, id: string): EmployeeRecord {
  const emp = ctx.store.getEmployee(id);
  if (!emp) fail('NOT_FOUND', 'Employee not found');
  return emp as EmployeeRecord;
}

function sessionInfo(ctx: Ctx, s: Pick<Session, 'role' | 'employee_id' | 'name'>): SessionInfo {
  const emp = s.employee_id ? ctx.store.getEmployee(s.employee_id) : null;
  return { role: s.role, name: s.name, employee_id: s.employee_id, department: emp?.department ?? null, period: ctx.store.getSettings() };
}

const INVALID = 'Invalid ID or access code';

const actions: Record<ActionName, { access: Access; run: Handler }> = {
  // ---- Session ---------------------------------------------------------
  login: {
    access: 'public',
    run: (ctx, p) => {
      const kind = oneOf(p, 'kind', ['employee', 'admin'] as const);
      const { platform } = ctx;
      if (kind === 'admin') {
        const username = str(p, 'username', { max: 60 }).toLowerCase();
        const password = str(p, 'password', { max: LIMITS.passwordMax, trim: false });
        const identity = 'admin';
        assertLoginAllowed(platform, identity);
        const sec = platform.secrets();
        const okUser = constantTimeEqual(username, sec.adminUsername.toLowerCase());
        const okPass = verifySecret(platform, password, sec.adminPasswordHash);
        if (!okUser || !okPass) {
          recordLoginFailure(platform, identity);
          fail('INVALID_CREDENTIALS', 'Invalid username or password');
        }
        clearLoginFailures(platform, identity);
        const data = { role: 'admin' as const, employee_id: null, name: 'Administrator' };
        return { token: createSession(ctx, data), ...sessionInfo(ctx, data) };
      }

      const id = normalizeEmployeeId(str(p, 'employeeId', { max: 20 }));
      const code = normalizeCode(str(p, 'accessCode', { max: LIMITS.codeMax }));
      if (!EMPLOYEE_ID_RE.test(id)) fail('INVALID_CREDENTIALS', INVALID);
      const identity = `emp:${id}`;
      assertLoginAllowed(platform, identity);
      const emp = ctx.store.getEmployee(id);
      // Always run the hash, even for unknown IDs, so timing doesn't reveal which IDs exist.
      const ok = verifySecret(platform, code, emp?.access_code_hash ?? `v1$${platform.hashIterations}$00$00`) && emp?.active_status === 'ACTIVE';
      if (!ok || !emp) {
        recordLoginFailure(platform, identity);
        fail('INVALID_CREDENTIALS', INVALID);
      }
      clearLoginFailures(platform, identity);
      const data = { role: 'employee' as const, employee_id: emp!.employee_id, name: emp!.employee_name };
      return { token: createSession(ctx, data), ...sessionInfo(ctx, data) };
    },
  },
  logout: {
    access: 'any',
    run: (ctx, _p, _s, token) => {
      endSession(ctx, token);
      return { done: true };
    },
  },
  getSession: { access: 'any', run: (ctx, _p, s) => sessionInfo(ctx, s!) },

  // ---- Employee (always scoped to the session's own ID) ---------------
  getMyDashboard: {
    access: 'employee',
    run: (ctx, _p, s) => {
      const emp = me(ctx, s!);
      const settings = ctx.store.getSettings();
      const m = currentMonth(settings);
      const rows = ctx.store.listPerformance({ employee_id: emp.employee_id });
      return {
        report: buildReport(emp, m, rows, ctx.store.listKpis(), settings, true),
        trend: trendFor(emp.employee_id, rows, m, 6),
        period: settings,
      };
    },
  },
  submitMyReport: {
    access: 'employee',
    run: (ctx, p, s) => {
      const emp = me(ctx, s!);
      const actuals = asObject(p.actuals, 'actuals') as Record<string, number>;
      return submitReport(ctx, emp, actuals);
    },
  },
  getMyHistory: {
    access: 'employee',
    run: (ctx, p, s) => {
      const emp = me(ctx, s!);
      return history(ctx, emp, monthRef(p), true);
    },
  },
  listMyMonths: {
    access: 'employee',
    run: (ctx, _p, s) => {
      const emp = me(ctx, s!);
      return monthsWithData(emp.employee_id, ctx.store.listPerformance({ employee_id: emp.employee_id }));
    },
  },

  // ---- Admin -----------------------------------------------------------
  getTeamOverview: { access: 'admin', run: (ctx, p) => teamOverview(ctx, monthRef(p)) },
  getEmployeeDashboard: {
    access: 'admin',
    run: (ctx, p) => {
      const emp = requireEmployee(ctx, employeeId(p));
      const settings = ctx.store.getSettings();
      const m = p.month === undefined && p.year === undefined ? currentMonth(settings) : monthRef(p);
      const rows = ctx.store.listPerformance({ employee_id: emp.employee_id });
      return { ...history(ctx, emp, m, false), trend: trendFor(emp.employee_id, rows, m, 6), months: monthsWithData(emp.employee_id, rows) };
    },
  },
  compareEmployees: {
    access: 'admin',
    run: (ctx, p) => {
      const m = monthRef(p);
      if (!Array.isArray(p.employeeIds) || p.employeeIds.length < 1 || p.employeeIds.length > 5) fail('VALIDATION', 'Pick 1 to 5 employees');
      const ids = (p.employeeIds as unknown[]).map((v) => employeeId({ v }, 'v'));
      const settings = ctx.store.getSettings();
      const kpis = ctx.store.listKpis();
      const rows = ctx.store.listPerformance({ month: m });
      return ids.map((id) => buildReport(requireEmployee(ctx, id), m, rows, kpis, settings, false));
    },
  },
  compareMonths: {
    access: 'admin',
    run: (ctx, p) => {
      const emp = requireEmployee(ctx, employeeId(p));
      const count = int(p, 'count', 2, 12);
      const settings = ctx.store.getSettings();
      const kpis = ctx.store.listKpis();
      const rows = ctx.store.listPerformance({ employee_id: emp.employee_id });
      return monthsEndingAt(currentMonth(settings), count).map((m) => buildReport(emp, m, rows, kpis, settings, false));
    },
  },
  getTeamTrend: {
    access: 'admin',
    run: (ctx, p) => {
      const end = p.month === undefined && p.year === undefined ? currentMonth(ctx.store.getSettings()) : monthRef(p);
      return teamTrend(ctx, end, int(p, 'count', 2, 24));
    },
  },
  exportReport: { access: 'admin', run: (ctx, p) => exportRows(ctx, monthRef(p)) },

  listKpis: { access: 'admin', run: (ctx) => sortKpis(ctx.store.listKpis()) },
  saveKpi: {
    access: 'admin',
    run: (ctx, p) =>
      ctx.platform.withLock(() => {
        const k = asObject(p.kpi, 'kpi');
        const existing = ctx.store.listKpis();
        const id = k.kpi_id === undefined || k.kpi_id === '' ? null : str(k, 'kpi_id', { max: 10 });
        const prev = id ? existing.find((x) => x.kpi_id === id) : undefined;
        if (id && !prev) fail('NOT_FOUND', 'KPI not found');
        const name = str(k, 'kpi_name', { max: LIMITS.nameMax });
        if (existing.some((x) => x.kpi_id !== id && x.kpi_name.toLowerCase() === name.toLowerCase())) fail('CONFLICT', 'A KPI with this name already exists', { kpi_name: 'Already exists' });
        const next = existing.reduce((mx, x) => Math.max(mx, Number(x.kpi_id.replace(/\D/g, '')) || 0), 0) + 1;
        const kpi: Kpi = {
          kpi_id: id ?? `K${String(next).padStart(2, '0')}`,
          kpi_name: name,
          description: str(k, 'description', { max: LIMITS.descriptionMax, required: false }),
          target: num(k, 'target', 0, LIMITS.maxTarget),
          active_status: k.active_status === undefined ? 'ACTIVE' : oneOf(k, 'active_status', ['ACTIVE', 'INACTIVE'] as const),
          sort_order: k.sort_order === undefined ? next : int(k, 'sort_order', 0, 999),
        };
        ctx.store.saveKpi(kpi);
        if (prev && prev.target !== kpi.target) retargetOpenMonth(ctx, kpi);
        return kpi;
      }),
  },

  listEmployees: {
    access: 'admin',
    run: (ctx) => ctx.store.listEmployees().map(toEmployee).sort((a, b) => a.employee_name.localeCompare(b.employee_name)),
  },
  saveEmployee: {
    access: 'admin',
    run: (ctx, p) =>
      ctx.platform.withLock(() => {
        const e = asObject(p.employee, 'employee');
        const isNew = p.isNew === true;
        const id = employeeId(e, 'employee_id');
        const prev = ctx.store.getEmployee(id);
        if (isNew && prev) fail('CONFLICT', 'This Employee ID already exists', { employee_id: 'Already exists' });
        if (!isNew && !prev) fail('NOT_FOUND', 'Employee not found');
        const base = {
          employee_id: id,
          employee_name: str(e, 'employee_name', { max: LIMITS.nameMax }),
          department: str(e, 'department', { max: LIMITS.departmentMax, required: false }),
          active_status: e.active_status === undefined ? ('ACTIVE' as const) : oneOf(e, 'active_status', ['ACTIVE', 'INACTIVE'] as const),
        };
        if (isNew) {
          const code = generateAccessCode(ctx.platform);
          ctx.store.saveEmployee({ ...base, access_code_hash: hashSecret(ctx.platform, normalizeCode(code)) });
          return { employee: base, access_code: code };
        }
        ctx.store.saveEmployee({ ...base, access_code_hash: prev!.access_code_hash });
        return { employee: base };
      }),
  },
  resetAccessCode: {
    access: 'admin',
    run: (ctx, p) =>
      ctx.platform.withLock(() => {
        const emp = requireEmployee(ctx, employeeId(p));
        const code = generateAccessCode(ctx.platform);
        ctx.store.saveEmployee({ ...emp, access_code_hash: hashSecret(ctx.platform, normalizeCode(code)) });
        return { access_code: code };
      }),
  },

  getPeriod: { access: 'admin', run: (ctx) => ctx.store.getSettings() },
  setReportingPeriod: {
    access: 'admin',
    run: (ctx, p) =>
      ctx.platform.withLock(() => {
        const m = monthRef(p);
        const s = { current_reporting_month: m.month, current_reporting_year: m.year, reporting_period_status: oneOf(p, 'status', ['OPEN', 'CLOSED'] as const) };
        ctx.store.saveSettings(s);
        return s;
      }),
  },
};

function history(ctx: Ctx, emp: EmployeeRecord, m: MonthRef, forOwner: boolean) {
  const settings = ctx.store.getSettings();
  const kpis = ctx.store.listKpis();
  const rows = ctx.store.listPerformance({ employee_id: emp.employee_id });
  const prevMonth = m.month === 1 ? { month: 12, year: m.year - 1 } : { month: m.month - 1, year: m.year };
  const previous = buildReport(emp, prevMonth, rows, kpis, settings, false);
  const report = buildReport(emp, m, rows, kpis, settings, forOwner);
  // History screens are read-only, except the employee's own open month.
  if (!(forOwner && sameMonth(currentMonth(settings), m))) report.editable = false;
  return { report, previous: previous.submitted ? previous : null };
}

/**
 * The single entry point. Parses the body, authenticates, authorises, rate-limits, runs the action
 * and wraps the result. Never throws: every failure becomes { ok: false, error }.
 */
export function handleRequest(ctx: Ctx, body: string): ApiResponse {
  try {
    if (typeof body !== 'string' || body.length === 0) fail('BAD_REQUEST', 'Empty request');
    if (body.length > LIMITS.maxBodyBytes) fail('BAD_REQUEST', 'Request too large');
    let parsed: unknown;
    try {
      parsed = JSON.parse(body);
    } catch {
      fail('BAD_REQUEST', 'Malformed JSON');
    }
    const req = asObject(parsed, 'request');
    const name = req.action;
    if (typeof name !== 'string' || !Object.prototype.hasOwnProperty.call(actions, name)) fail('BAD_REQUEST', 'Unknown action');
    const action = actions[name as ActionName];
    const payload = asObject(req.payload);

    let session: Session | null = null;
    if (action.access !== 'public') {
      session = readSession(ctx, req.token);
      assertSessionRate(ctx.platform, session);
      if (action.access === 'admin' && session.role !== 'admin') fail('FORBIDDEN', 'Administrators only');
      if (action.access === 'employee' && session.role !== 'employee') fail('FORBIDDEN', 'Employees only');
    }
    return { ok: true, data: action.run(ctx, payload, session, req.token) };
  } catch (e) {
    if (e instanceof ApiError) return { ok: false, error: { code: e.code, message: e.message, ...(e.fields ? { fields: e.fields } : {}) } };
    console.error(e);
    return { ok: false, error: { code: 'INTERNAL', message: 'Something went wrong. Please try again' } };
  }
}

export { hashSecret, generateAccessCode, normalizeCode };
