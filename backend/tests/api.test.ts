import { beforeEach, describe, expect, it } from 'vitest';
import { achievementPct, overallPct, statusFor } from '../src/core/achievement';
import { handleRequest } from '../src/core/api';
import { generateAccessCode, hashSecret, verifySecret } from '../src/core/auth';
import type { Ctx } from '../src/core/ports';
import type { ApiResponse } from '../src/core/types';
import { MemoryStore } from '../src/infra/memoryStore';
import { createNodePlatform, type NodePlatform } from '../mock/nodePlatform';
import { DEMO, buildSeed } from '../mock/seed';

let platform: NodePlatform;
let store: MemoryStore;
let ctx: Ctx;

function call<T = any>(action: string, payload: unknown = {}, token?: string): ApiResponse<T> {
  return handleRequest(ctx, JSON.stringify({ action, payload, token })) as ApiResponse<T>;
}
function ok<T = any>(r: ApiResponse<T>): T {
  if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message}`);
  return r.data;
}
const errCode = (r: ApiResponse) => (r.ok ? 'OK' : r.error.code);

const [sara, omar] = DEMO.employees;
const loginEmp = (e: { employee_id: string; code: string }) =>
  ok(call('login', { kind: 'employee', employeeId: e.employee_id, accessCode: e.code })).token as string;
const loginAdmin = () => ok(call('login', { kind: 'admin', ...DEMO.admin })).token as string;
const fullActuals = { K01: 270, K02: 92, K03: 14, K04: 80 };

beforeEach(() => {
  platform = createNodePlatform({ hashIterations: 50 });
  platform.setSecrets({ pepper: 'p', adminUsername: 'admin', adminPasswordHash: '' });
  platform.setSecrets({ pepper: 'p', adminUsername: 'admin', adminPasswordHash: hashSecret(platform, DEMO.admin.password) });
  store = new MemoryStore(buildSeed(platform));
  ctx = { store, platform };
});

describe('achievement maths', () => {
  it('computes actual / target * 100 with one decimal, uncapped', () => {
    expect(achievementPct(270, 250)).toBe(108);
    expect(achievementPct(1, 3)).toBe(33.3);
    expect(achievementPct(500, 100)).toBe(500);
  });
  it('never divides by zero', () => {
    expect(achievementPct(10, 0)).toBe(0);
    expect(achievementPct(0, 0)).toBe(0);
  });
  it('maps statuses at the thresholds', () => {
    expect(statusFor(100)).toBe('ACHIEVED');
    expect(statusFor(99.9)).toBe('ON_TRACK');
    expect(statusFor(80)).toBe('ON_TRACK');
    expect(statusFor(79.9)).toBe('BELOW_TARGET');
    expect(statusFor(null)).toBe('NOT_SUBMITTED');
  });
  it('averages KPI percentages for the overall figure', () => {
    expect(overallPct([{ achievement: 108 }, { achievement: 92 }, { achievement: 70 }, { achievement: 100 }])).toBe(92.5);
    expect(overallPct([])).toBeNull();
  });
});

describe('hashing and codes', () => {
  it('verifies the right secret and rejects others', () => {
    const h = hashSecret(platform, 'ABCD1234');
    expect(h).toMatch(/^v1\$50\$[a-f0-9]{32}\$[a-f0-9]{64}$/);
    expect(verifySecret(platform, 'ABCD1234', h)).toBe(true);
    expect(verifySecret(platform, 'ABCD1235', h)).toBe(false);
    expect(verifySecret(platform, 'ABCD1234', 'garbage')).toBe(false);
  });
  it('generates unambiguous codes', () => {
    for (let i = 0; i < 50; i++) expect(generateAccessCode(platform)).toMatch(/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
  });
  it('never stores plaintext codes', () => {
    for (const e of store.data.employees) expect(e.access_code_hash).not.toContain(DEMO.employees.find((d) => d.employee_id === e.employee_id)!.code);
  });
});

describe('login', () => {
  it('accepts a valid employee, case- and dash-insensitive', () => {
    const r = ok(call('login', { kind: 'employee', employeeId: ' emp-001 ', accessCode: 'k7mq4trx' }));
    expect(r.role).toBe('employee');
    expect(r.employee_id).toBe('EMP-001');
    expect(r.token).toMatch(/^[a-f0-9]{64}$/);
  });
  it('gives the same error for a wrong code and an unknown ID', () => {
    const a = call('login', { kind: 'employee', employeeId: 'EMP-001', accessCode: 'WRONG-CODE' });
    const b = call('login', { kind: 'employee', employeeId: 'EMP-999', accessCode: 'K7MQ-4TRX' });
    expect(a).toEqual(b);
    expect(errCode(a)).toBe('INVALID_CREDENTIALS');
  });
  it('refuses inactive employees', () => {
    const k = DEMO.employees[5];
    expect(errCode(call('login', { kind: 'employee', employeeId: k.employee_id, accessCode: k.code }))).toBe('INVALID_CREDENTIALS');
  });
  it('accepts the admin and rejects a wrong password', () => {
    expect(ok(call('login', { kind: 'admin', ...DEMO.admin })).role).toBe('admin');
    expect(errCode(call('login', { kind: 'admin', username: 'admin', password: 'nope' }))).toBe('INVALID_CREDENTIALS');
  });
  it('locks an ID after 5 failures, then unlocks after 15 minutes', () => {
    for (let i = 0; i < 5; i++) call('login', { kind: 'employee', employeeId: 'EMP-001', accessCode: 'AAAA-AAAA' });
    expect(errCode(call('login', { kind: 'employee', employeeId: 'EMP-001', accessCode: sara.code }))).toBe('RATE_LIMITED');
    // Other IDs are unaffected.
    expect(errCode(call('login', { kind: 'employee', employeeId: omar.employee_id, accessCode: omar.code }))).toBe('OK');
    platform.advance(15 * 60 * 1000 + 1000);
    expect(errCode(call('login', { kind: 'employee', employeeId: 'EMP-001', accessCode: sara.code }))).toBe('OK');
  });
});

describe('sessions and access control', () => {
  it('rejects missing, fake and expired tokens', () => {
    expect(errCode(call('getMyDashboard'))).toBe('UNAUTHENTICATED');
    expect(errCode(call('getMyDashboard', {}, 'f'.repeat(64)))).toBe('UNAUTHENTICATED');
    const t = loginEmp(sara);
    platform.advance(6 * 60 * 60 * 1000 + 1000);
    expect(errCode(call('getMyDashboard', {}, t))).toBe('UNAUTHENTICATED');
  });
  it('ends the session on logout', () => {
    const t = loginEmp(sara);
    ok(call('logout', {}, t));
    expect(errCode(call('getMyDashboard', {}, t))).toBe('UNAUTHENTICATED');
  });
  it('blocks employees from every admin action', () => {
    const t = loginEmp(sara);
    for (const a of ['getTeamOverview', 'getEmployeeDashboard', 'compareEmployees', 'exportReport', 'listEmployees', 'saveKpi', 'saveEmployee', 'resetAccessCode', 'setReportingPeriod']) {
      expect(errCode(call(a, { month: 12, year: 2026, employeeId: 'EMP-002' }, t))).toBe('FORBIDDEN');
    }
  });
  it('ignores an employeeId sent by an employee: data always comes from the session', () => {
    const t = loginEmp(sara);
    const d = ok(call('getMyDashboard', { employeeId: 'EMP-002' }, t));
    expect(d.report.employee_id).toBe('EMP-001');
    const h = ok(call('getMyHistory', { month: 11, year: 2026, employeeId: 'EMP-002' }, t));
    expect(h.report.employee_id).toBe('EMP-001');
    ok(call('submitMyReport', { actuals: fullActuals, employeeId: 'EMP-002' }, t));
    expect(store.listPerformance({ employee_id: 'EMP-002', month: DEMO.current }).map((r) => r.actual)).not.toEqual([270, 92, 14, 80]);
  });
  it('cuts off a deactivated employee mid-session', () => {
    const t = loginEmp(sara);
    store.saveEmployee({ ...store.getEmployee('EMP-001')!, active_status: 'INACTIVE' });
    expect(errCode(call('getMyDashboard', {}, t))).toBe('UNAUTHENTICATED');
  });
  it('rate-limits a session above 120 requests a minute', () => {
    const t = loginEmp(sara);
    for (let i = 0; i < 120; i++) call('getSession', {}, t);
    expect(errCode(call('getSession', {}, t))).toBe('RATE_LIMITED');
  });
  it('rejects malformed requests', () => {
    expect(errCode(handleRequest(ctx, ''))).toBe('BAD_REQUEST');
    expect(errCode(handleRequest(ctx, '{bad'))).toBe('BAD_REQUEST');
    expect(errCode(handleRequest(ctx, JSON.stringify({ action: 'dropTables' })))).toBe('BAD_REQUEST');
    expect(errCode(handleRequest(ctx, JSON.stringify({ action: '__proto__' })))).toBe('BAD_REQUEST');
    expect(errCode(handleRequest(ctx, 'x'.repeat(30_000)))).toBe('BAD_REQUEST');
  });
});

describe('monthly submission', () => {
  it('saves, computes on the server and shows on both dashboards at once', () => {
    const t = loginEmp(sara);
    const rep = ok(call('submitMyReport', { actuals: fullActuals }, t));
    expect(rep.kpis.map((k: any) => k.achievement)).toEqual([108, 92, 70, 100]);
    expect(rep.overall).toBe(92.5);
    expect(rep.status).toBe('ON_TRACK');
    const admin = loginAdmin();
    const o = ok(call('getTeamOverview', DEMO.current, admin));
    expect(o.rows.find((r: any) => r.employee_id === 'EMP-001')).toMatchObject({ submitted: true, overall: 92.5 });
  });
  it('updates in place: one row per KPI, submission date kept', () => {
    const t = loginEmp(sara);
    ok(call('submitMyReport', { actuals: fullActuals }, t));
    const first = store.listPerformance({ employee_id: 'EMP-001', month: DEMO.current });
    platform.advance(60_000);
    ok(call('submitMyReport', { actuals: { ...fullActuals, K01: 300 } }, t));
    const second = store.listPerformance({ employee_id: 'EMP-001', month: DEMO.current });
    expect(second).toHaveLength(4);
    expect(second.find((r) => r.kpi_id === 'K01')!.actual).toBe(300);
    expect(second[0].submission_date).toBe(first[0].submission_date);
    expect(second[0].updated_at > first[0].updated_at).toBe(true);
  });
  it('validates every value', () => {
    const t = loginEmp(sara);
    const r = call('submitMyReport', { actuals: { K01: -1, K02: 1.5, K03: 'ten', XX: 3 } }, t);
    expect(errCode(r)).toBe('VALIDATION');
    if (!r.ok) expect(Object.keys(r.error.fields!).sort()).toEqual(['K01', 'K02', 'K03', 'K04', 'XX']);
  });
  it('refuses writes when the period is closed and keeps history untouched', () => {
    const before = JSON.stringify(store.listPerformance({ month: { month: 11, year: 2026 } }));
    const admin = loginAdmin();
    ok(call('setReportingPeriod', { ...DEMO.current, status: 'CLOSED' }, admin));
    const t = loginEmp(sara);
    expect(errCode(call('submitMyReport', { actuals: fullActuals }, t))).toBe('PERIOD_CLOSED');
    ok(call('setReportingPeriod', { month: 1, year: 2027, status: 'OPEN' }, admin));
    ok(call('submitMyReport', { actuals: fullActuals }, t));
    expect(JSON.stringify(store.listPerformance({ month: { month: 11, year: 2026 } }))).toBe(before);
    expect(store.listPerformance({ employee_id: 'EMP-001', month: { month: 1, year: 2027 } })).toHaveLength(4);
  });
  it('snapshots targets: changing a target updates the open month only', () => {
    const t = loginEmp(sara);
    ok(call('submitMyReport', { actuals: fullActuals }, t));
    const admin = loginAdmin();
    ok(call('saveKpi', { kpi: { ...store.listKpis()[0], target: 300 } }, admin));
    expect(store.listPerformance({ employee_id: 'EMP-001', month: DEMO.current }).find((r) => r.kpi_id === 'K01')!.target).toBe(300);
    expect(store.listPerformance({ employee_id: 'EMP-001', month: { month: 11, year: 2026 } }).find((r) => r.kpi_id === 'K01')!.target).toBe(250);
  });
});

describe('history', () => {
  it('lists months with data and returns read-only past reports', () => {
    const t = loginEmp(sara);
    const months = ok(call('listMyMonths', {}, t));
    expect(months[0]).toEqual({ month: 11, year: 2026 });
    const h = ok(call('getMyHistory', { month: 11, year: 2026 }, t));
    expect(h.report.editable).toBe(false);
    expect(h.report.kpis).toHaveLength(4);
    expect(h.previous.month).toBe(10);
  });
});

describe('admin', () => {
  it('counts submitted and missing reports for a month', () => {
    const admin = loginAdmin();
    const o = ok(call('getTeamOverview', DEMO.current, admin));
    expect(o.total_employees).toBe(5);
    expect(o.submitted).toBe(2);
    expect(o.missing).toBe(3);
    const sep = ok(call('getTeamOverview', { month: 9, year: 2026 }, admin));
    expect(sep.missing).toBe(1); // EMP-004 skipped September
  });
  it('creates employees with a one-time code that works for login', () => {
    const admin = loginAdmin();
    const r = ok(call('saveEmployee', { isNew: true, employee: { employee_id: 'emp-010', employee_name: 'New Rep', department: 'Giza', active_status: 'ACTIVE' } }, admin));
    expect(r.employee.employee_id).toBe('EMP-010');
    expect(JSON.stringify(ok(call('listEmployees', {}, admin)))).not.toContain('access_code_hash');
    expect(errCode(call('login', { kind: 'employee', employeeId: 'EMP-010', accessCode: r.access_code }))).toBe('OK');
    const reset = ok(call('resetAccessCode', { employeeId: 'EMP-010' }, admin));
    expect(errCode(call('login', { kind: 'employee', employeeId: 'EMP-010', accessCode: r.access_code }))).toBe('INVALID_CREDENTIALS');
    expect(errCode(call('login', { kind: 'employee', employeeId: 'EMP-010', accessCode: reset.access_code }))).toBe('OK');
  });
  it('adds KPIs with new IDs and rejects duplicates', () => {
    const admin = loginAdmin();
    const k = ok(call('saveKpi', { kpi: { kpi_name: 'Samples Given', target: 0 } }, admin));
    expect(k.kpi_id).toBe('K05');
    expect(errCode(call('saveKpi', { kpi: { kpi_name: 'samples given', target: 5 } }, admin))).toBe('CONFLICT');
  });
  it('exports one row per employee and KPI', () => {
    const admin = loginAdmin();
    expect(ok(call('exportReport', { month: 11, year: 2026 }, admin))).toHaveLength(5 * 4);
  });
  it('compares employees and months', () => {
    const admin = loginAdmin();
    expect(ok(call('compareEmployees', { employeeIds: ['EMP-001', 'EMP-002'], month: 11, year: 2026 }, admin))).toHaveLength(2);
    expect(ok(call('compareMonths', { employeeId: 'EMP-001', count: 6 }, admin))).toHaveLength(6);
    expect(ok(call('getTeamTrend', { count: 6 }, admin))).toHaveLength(6);
  });
});
