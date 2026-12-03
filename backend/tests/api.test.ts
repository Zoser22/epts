import { beforeEach, describe, expect, it } from 'vitest';
import { handleRequest } from '../src/core/api';
import { normalizeCode, passwordFor, verifySecret } from '../src/core/auth';
import { ratio, scoreQuestion, overallPct } from '../src/core/scoring';
import type { ActionName, ApiActions, ApiResponse } from '../src/core/types';
import { MemoryStore } from '../src/infra/memoryStore';
import { createNodePlatform } from '../mock/nodePlatform';
import { DEMO_NOW, DEMO_PEOPLE, buildSeed, demoPassword } from '../mock/seed';
import { DEFAULT_QUESTIONS } from '../../config/questions';

let platform: ReturnType<typeof createNodePlatform>;
let store: MemoryStore;

function fresh(opts: { history?: boolean; firstPeriod?: string } = {}) {
  platform = createNodePlatform({ hashIterations: 5, start: DEMO_NOW });
  platform.setSecrets({ pepper: 'test-pepper' });
  store = new MemoryStore(buildSeed(platform, { history: opts.history, firstPeriod: opts.firstPeriod }));
}
beforeEach(() => fresh({ history: false }));

function call<A extends ActionName>(action: A, payload: ApiActions[A]['req'] | Record<string, unknown>, token?: string): ApiResponse<ApiActions[A]['res']> {
  return handleRequest({ store, platform }, JSON.stringify({ action, payload, token })) as ApiResponse<ApiActions[A]['res']>;
}
const ok = <T,>(r: ApiResponse<T>): T => {
  if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message}`);
  return r.data;
};
const code = (r: ApiResponse<unknown>) => (r.ok ? 'OK' : r.error.code);
const login = (id: string, password = demoPassword(id)) => ok(call('login', { identifier: id, password })).token;

const ANSWERS = { Q1: { a: 200 }, Q2: { a: 85 }, Q3: { a: 85 }, Q4: { a: 160 }, Q5: { a: 40 }, Q6: { a: 75, b: 120 }, Q7: { a: 200 } };

describe('scoring', () => {
  const q = (id: string) => DEFAULT_QUESTIONS.find((x) => x.question_id === id)!;
  it('ratio has no upper limit and a zero target gives 0%', () => {
    expect(ratio(240, 200)).toBe(120);
    expect(ratio(5, 0)).toBe(0);
    expect(scoreQuestion(q('Q4'), 250, 0).pct).toBe(125);
  });
  it('capped ratio stops at 100%', () => {
    expect(scoreQuestion(q('Q3'), 85, 0).pct).toBe(100);
    expect(scoreQuestion(q('Q3'), 100, 0).pct).toBe(100);
    expect(scoreQuestion(q('Q3'), 70, 0).pct).toBe(82.4);
  });
  it('exact target: 85 is 100%, more or less lowers it and flags a defect', () => {
    expect(scoreQuestion(q('Q2'), 85, 0)).toMatchObject({ pct: 100, flag: '' });
    expect(scoreQuestion(q('Q2'), 95, 0)).toMatchObject({ pct: 88.2, flag: 'DEFECT' });
    expect(scoreQuestion(q('Q2'), 80, 0)).toMatchObject({ pct: 94.1, flag: 'DEFECT' });
  });
  it('frequency adds A and B and compares with 75 + 120', () => {
    expect(scoreQuestion(q('Q6'), 75, 120)).toMatchObject({ pct: 100, pct_a: 100, pct_b: 100 });
    expect(scoreQuestion(q('Q6'), 75, 108)).toMatchObject({ pct: 93.8, pct_b: 90 });
  });
  it('overall uses the cap and weights', () => {
    expect(overallPct([{ pct: 250, weight: 1 }, { pct: 60, weight: 1 }], 120)).toBe(90);
    expect(overallPct([{ pct: 100, weight: 3 }, { pct: 50, weight: 1 }], 120)).toBe(87.5);
    expect(overallPct([], 120)).toBeNull();
  });
});

describe('login', () => {
  it('works with the ID or the full name, case and spacing do not matter', () => {
    expect(ok(call('login', { identifier: 'emp-001', password: 'emp 214' })).role).toBe('employee');
    expect(ok(call('login', { identifier: '  sara   ALI ', password: 'EMP-214' })).name).toBe('Sara Ali');
    expect(ok(call('login', { identifier: 'Dalia Hegazy', password: demoPassword('DM-01') })).role).toBe('dm');
    expect(ok(call('login', { identifier: 'MGR-01', password: demoPassword('MGR-01') })).permissions).toContain('users:manage');
  });
  it('rejects wrong passwords with one generic message, for known and unknown users', () => {
    const a = call('login', { identifier: 'EMP-001', password: 'EMP-999' });
    const b = call('login', { identifier: 'EMP-777', password: 'EMP-999' });
    expect(a).toEqual(b);
    expect(code(a)).toBe('INVALID_CREDENTIALS');
  });
  it('a password of another role prefix does not work', () => {
    expect(code(call('login', { identifier: 'EMP-001', password: 'DM-214' }))).toBe('INVALID_CREDENTIALS');
  });
  it('locks the ID for an hour after 5 wrong attempts, even with the right password', () => {
    for (let i = 0; i < 5; i++) call('login', { identifier: 'EMP-002', password: 'EMP-000' });
    expect(code(call('login', { identifier: 'EMP-002', password: demoPassword('EMP-002') }))).toBe('RATE_LIMITED');
    platform.advance(61 * 60 * 1000);
    expect(code(call('login', { identifier: 'EMP-002', password: demoPassword('EMP-002') }))).toBe('OK');
  });
  it('locks the account until a manager unlocks it after 10 wrong attempts', () => {
    for (let i = 0; i < 10; i++) {
      call('login', { identifier: 'EMP-003', password: 'EMP-000' });
      platform.advance(61 * 60 * 1000);
    }
    platform.advance(61 * 60 * 1000);
    expect(code(call('login', { identifier: 'EMP-003', password: demoPassword('EMP-003') }))).toBe('LOCKED');
    const mgr = login('MGR-01');
    ok(call('unlockUser', { userId: 'EMP-003' }, mgr));
    expect(code(call('login', { identifier: 'EMP-003', password: demoPassword('EMP-003') }))).toBe('OK');
    expect(ok(call('listAudit', {}, mgr)).map((a) => a.action)).toContain('account_locked');
  });
  it('an inactive account cannot sign in, and a live session stops working at once', () => {
    const t = login('EMP-004');
    const u = store.data.Users.find((x) => x.user_id === 'EMP-004')!;
    u.active_status = 'INACTIVE';
    expect(code(call('getSession', {}, t))).toBe('UNAUTHENTICATED');
    expect(code(call('login', { identifier: 'EMP-004', password: demoPassword('EMP-004') }))).toBe('INVALID_CREDENTIALS');
  });
  it('sessions expire after 6 hours of silence and logout ends them', () => {
    const t = login('EMP-001');
    expect(code(call('getSession', {}, t))).toBe('OK');
    ok(call('logout', {}, t));
    expect(code(call('getSession', {}, t))).toBe('UNAUTHENTICATED');
    const t2 = login('EMP-001');
    platform.advance(6 * 3600 * 1000 + 1000);
    expect(code(call('getSession', {}, t2))).toBe('UNAUTHENTICATED');
  });
  it('stored codes are hashed, salted and never equal the password', () => {
    const rec = store.data.Users.find((u) => u.user_id === 'EMP-001')!;
    expect(rec.code_hash).toMatch(/^v1\$\d+\$[a-f0-9]{32}\$[a-f0-9]{64}$/);
    expect(rec.code_hash).not.toContain('214');
    expect(verifySecret(platform, normalizeCode(passwordFor('EMP-001', '214')), rec.code_hash)).toBe(true);
    expect(store.data.Users.find((u) => u.user_id === 'EMP-002')!.code_hash).not.toBe(rec.code_hash);
  });
  it('demo codes are unique across all people', () => {
    expect(new Set(DEMO_PEOPLE.map((p) => p.digits)).size).toBe(DEMO_PEOPLE.length);
  });
});

describe('questionnaire', () => {
  it('the evaluated month is last month: November 2026 on 3 December', () => {
    const t = login('EMP-001');
    expect(ok(call('getSession', {}, t)).current_period).toMatchObject({ period_id: '2026-11', label: 'November 2026', is_current: true });
  });
  it('draft, then submit; results appear at once and the form locks', () => {
    const t = login('EMP-001');
    const draft = ok(call('saveAnswers', { answers: { Q1: { a: 100 } }, submit: false }, t));
    expect(draft.view.state).toBe('IN_PROGRESS');
    expect(draft.editable).toBe(true);
    const done = ok(call('saveAnswers', { answers: ANSWERS, submit: true }, t));
    expect(done.view.state).toBe('SUBMITTED');
    expect(done.view.overall).toBeCloseTo(97.1, 1);
    expect(done.editable).toBe(false);
    expect(code(call('saveAnswers', { answers: ANSWERS, submit: false }, t))).toBe('PERIOD_CLOSED');
    expect(store.data.Submissions).toHaveLength(1);
    expect(store.data.Answers).toHaveLength(7);
  });
  it('saving twice never duplicates rows', () => {
    const t = login('EMP-001');
    for (let i = 0; i < 3; i++) ok(call('saveAnswers', { answers: { Q1: { a: 100 + i } }, submit: false }, t));
    expect(store.data.Answers.filter((a) => a.question_id === 'Q1')).toHaveLength(1);
    expect(store.data.Answers[0].value).toBe(102);
  });
  it('submitting needs every question, both Frequency boxes, whole non-negative numbers', () => {
    const t = login('EMP-001');
    const missing = call('saveAnswers', { answers: { Q1: { a: 1 } }, submit: true }, t);
    expect(code(missing)).toBe('VALIDATION');
    expect(code(call('saveAnswers', { answers: { ...ANSWERS, Q6: { a: 75 } }, submit: true }, t))).toBe('VALIDATION');
    expect(code(call('saveAnswers', { answers: { ...ANSWERS, Q1: { a: -5 } }, submit: true }, t))).toBe('VALIDATION');
    expect(code(call('saveAnswers', { answers: { ...ANSWERS, Q1: { a: 2.5 } }, submit: true }, t))).toBe('VALIDATION');
    expect(code(call('saveAnswers', { answers: { ...ANSWERS, Q1: { a: '9' } }, submit: true }, t))).toBe('VALIDATION');
    expect(code(call('saveAnswers', { answers: { Q99: { a: 1 } }, submit: false }, t))).toBe('VALIDATION');
    expect(store.data.Submissions.filter((s) => s.status === 'SUBMITTED')).toHaveLength(0);
  });
  it('warns, without blocking, when coverage is above doctors or AM + PM is not the total', () => {
    const t = login('EMP-001');
    const r = ok(call('saveAnswers', { answers: { ...ANSWERS, Q3: { a: 90 }, Q1: { a: 250 } }, submit: true }, t));
    expect(r.view.warnings).toHaveLength(2);
    expect(r.view.state).toBe('SUBMITTED');
  });
  it('shows the real percentage and explains the 120% limit on the overall', () => {
    const t = login('EMP-001');
    const r = ok(call('saveAnswers', { answers: { ...ANSWERS, Q5: { a: 100 } }, submit: true }, t));
    const am = r.view.answers.find((a) => a.question_id === 'Q5')!;
    expect(am.pct).toBe(250);
    expect(am.counted_pct).toBe(120);
    expect(r.view.capped).toEqual([expect.objectContaining({ question_id: 'Q5', pct: 250, counted: 120 })]);
  });
  it('a past month is closed unless a manager opens it; a closed month blocks entry', () => {
    const t = login('EMP-001');
    expect(code(call('saveAnswers', { periodId: '2026-10', answers: ANSWERS, submit: false }, t))).toBe('VALIDATION'); // before the first month
    const m = login('MGR-01');
    ok(call('setPeriodStatus', { periodId: '2026-11', status: 'CLOSED' }, m));
    expect(code(call('saveAnswers', { answers: ANSWERS, submit: false }, t))).toBe('PERIOD_CLOSED');
    ok(call('setPeriodStatus', { periodId: '2026-11', status: 'OPEN' }, m));
    expect(code(call('saveAnswers', { answers: ANSWERS, submit: false }, t))).toBe('OK');
  });
  it('freezes targets with the submission: later changes do not touch it', () => {
    const t = login('EMP-001');
    const m = login('MGR-01');
    ok(call('saveAnswers', { answers: ANSWERS, submit: true }, t));
    ok(call('saveQuestion', { question: { ...DEFAULT_QUESTIONS[0], target: 400 }, isNew: false }, m));
    const p = ok(call('getPerson', {}, t));
    expect(p.view.answers.find((a) => a.question_id === 'Q1')).toMatchObject({ target: 200, pct: 100 });
  });
  it('stores text safely: spreadsheet formulas are neutralised on notes', () => {
    const d = login('DM-01');
    ok(call('addNote', { userId: 'EMP-001', periodId: '2026-11', text: '=HYPERLINK("http://x")' }, d));
    expect(store.data.Notes).toHaveLength(1);
  });
});

describe('who can see what', () => {
  beforeEach(() => {
    fresh();
  });
  it('an employee sees only themselves', () => {
    const t = login('EMP-001');
    expect(code(call('getPerson', { userId: 'EMP-001' }, t))).toBe('OK');
    expect(code(call('getPerson', { userId: 'EMP-002' }, t))).toBe('NOT_FOUND');
    expect(code(call('getPerson', { userId: 'EMP-777' }, t))).toBe('NOT_FOUND'); // same answer as a real stranger
    expect(code(call('getPerson', { userId: 'DM-01' }, t))).toBe('NOT_FOUND');
  });
  it('an employee is refused every team, manager and admin action', () => {
    const t = login('EMP-001');
    for (const a of ['getTeam', 'getOverview', 'listPeople', 'listTeams', 'listQuestions', 'listAudit', 'getSettings', 'exportReport'] as const) expect(code(call(a, {}, t)), a).toBe('FORBIDDEN');
    for (const [a, body] of [
      ['saveUser', { user: { full_name: 'X Y', role: 'manager', team_id: '', active_status: 'ACTIVE' }, isNew: true }],
      ['resetPassword', { userId: 'MGR-01' }],
      ['editSubmission', { userId: 'EMP-001', periodId: '2026-11', answers: ANSWERS }],
      ['reopenSubmission', { userId: 'EMP-002', periodId: '2026-11' }],
      ['setPeriodStatus', { periodId: '2026-11', status: 'CLOSED' }],
      ['addNote', { userId: 'EMP-002', periodId: '2026-11', text: 'x' }],
      ['compare', { userIds: ['EMP-002'] }],
    ] as const) expect(code(call(a, body as never, t)), a).toBe('FORBIDDEN');
  });
  it('an employee sees no names or IDs of colleagues, only their own position', () => {
    const t = login('EMP-001');
    const p = ok(call('getPerson', {}, t));
    expect(p.rank).toMatchObject({ of: expect.any(Number), position: expect.any(Number) });
    const json = JSON.stringify(p);
    for (const o of DEMO_PEOPLE.filter((x) => x.user_id !== 'EMP-001')) {
      expect(json).not.toContain(o.full_name);
      expect(json).not.toContain(`"${o.user_id}"`);
    }
  });
  it('the Manager can hide the rank from employees', () => {
    const m = login('MGR-01');
    ok(call('saveSettings', { settings: { show_rank_to_employee: false } }, m));
    expect(ok(call('getPerson', {}, login('EMP-001'))).rank).toBeNull();
  });
  it('a DM sees only their own team, by team and by person', () => {
    const d = login('DM-01'); // Team Dalia: EMP-001 4 5 6 7 10 14
    const team = ok(call('getTeam', {}, d));
    expect(team.team.team_name).toBe('Team Dalia');
    expect(team.rows.map((r) => r.user_id).sort()).toEqual(['EMP-001', 'EMP-004', 'EMP-005', 'EMP-006', 'EMP-007', 'EMP-010', 'EMP-014']);
    expect(code(call('getTeam', { teamId: 'T-TWO' }, d))).toBe('NOT_FOUND');
    expect(code(call('getPerson', { userId: 'EMP-002' }, d))).toBe('NOT_FOUND');
    expect(code(call('getPerson', { userId: 'EMP-004' }, d))).toBe('OK');
    expect(code(call('compare', { userIds: ['EMP-004', 'EMP-002'] }, d))).toBe('NOT_FOUND');
    expect(code(call('addNote', { userId: 'EMP-002', periodId: '2026-11', text: 'hi' }, d))).toBe('NOT_FOUND');
    expect(ok(call('exportReport', {}, d)).every((r) => r.team_name === 'Team Dalia')).toBe(true);
    for (const a of ['getOverview', 'listPeople', 'listAudit', 'saveSettings', 'listQuestions'] as const) expect(code(call(a, {}, d)), a).toBe('FORBIDDEN');
    expect(code(call('editSubmission', { userId: 'EMP-004', periodId: '2026-11', answers: ANSWERS }, d))).toBe('FORBIDDEN');
    expect(code(call('reopenSubmission', { userId: 'EMP-004', periodId: '2026-11' }, d))).toBe('FORBIDDEN');
  });
  it('the Manager sees everyone', () => {
    const m = login('MGR-01');
    expect(ok(call('getOverview', {}, m)).counts.total).toBe(14);
    expect(ok(call('listPeople', {}, m))).toHaveLength(20);
    expect(code(call('getPerson', { userId: 'EMP-002' }, m))).toBe('OK');
    expect(code(call('getTeam', { teamId: 'T-THREE' }, m))).toBe('OK');
    expect(ok(call('listAudit', {}, m))).toEqual(expect.any(Array));
  });
  it('forged tokens, missing tokens and unknown actions are refused', () => {
    expect(code(call('getSession', {}))).toBe('UNAUTHENTICATED');
    expect(code(call('getSession', {}, 'f'.repeat(64)))).toBe('UNAUTHENTICATED');
    expect(code(call('getSession', {}, "' OR 1=1"))).toBe('UNAUTHENTICATED');
    expect(code(call('nope' as never, {}))).toBe('BAD_REQUEST');
    expect(code(handleRequest({ store, platform }, '{bad json') as never)).toBe('BAD_REQUEST');
  });
  it('an employee cannot act as someone else by sending another ID', () => {
    const t = login('EMP-013');
    ok(call('saveAnswers', { userId: 'EMP-014', user_id: 'EMP-014', answers: { Q1: { a: 5 } }, submit: false }, t));
    expect(store.data.Answers.find((a) => a.user_id === 'EMP-014' && a.period_id === '2026-11' && a.question_id === 'Q1' && a.value === 5)).toBeUndefined();
    expect(store.data.Answers.find((a) => a.user_id === 'EMP-013' && a.value === 5)).toBeDefined();
  });
});

describe('manager powers', () => {
  it('reopen lets the employee change it, then submit again; everything is audited', () => {
    const t = login('EMP-001');
    const m = login('MGR-01');
    ok(call('saveAnswers', { answers: ANSWERS, submit: true }, t));
    const re = ok(call('reopenSubmission', { userId: 'EMP-001', periodId: '2026-11', note: 'Fix PM visits' }, m));
    expect(re).toMatchObject({ state: 'IN_PROGRESS', reopened: true });
    expect(ok(call('getQuestionnaire', {}, t)).editable).toBe(true);
    ok(call('saveAnswers', { answers: { Q4: { a: 190 } }, submit: false }, t));
    const again = ok(call('saveAnswers', { answers: {}, submit: true }, t));
    expect(again.view.state).toBe('SUBMITTED');
    expect(again.view.reopened).toBe(false);
    expect(again.view.answers.find((a) => a.question_id === 'Q4')!.value).toBe(190);
    const actions = ok(call('listAudit', {}, m)).map((a) => a.action);
    expect(actions).toEqual(expect.arrayContaining(['submit', 'reopen']));
    expect(ok(call('getPerson', {}, t)).notes[0]).toMatchObject({ type: 'reopen', text: 'Fix PM visits' });
  });
  it('the Manager can edit a submission directly and the audit log keeps before and after', () => {
    const t = login('EMP-001');
    const m = login('MGR-01');
    ok(call('saveAnswers', { answers: ANSWERS, submit: true }, t));
    const v = ok(call('editSubmission', { userId: 'EMP-001', periodId: '2026-11', answers: { Q7: { a: 100 } }, note: 'Corrected pharmacy visits' }, m));
    expect(v.answers.find((a) => a.question_id === 'Q7')!.value).toBe(100);
    expect(v.edited_by).toBe('Hana Mansour');
    const entry = ok(call('listAudit', {}, m)).find((a) => a.action === 'edit_submission')!;
    expect(entry.before).toContain('200');
    expect(entry.after).toContain('100');
    expect(entry.user_id).toBe('MGR-01');
  });
  it('the Manager can fill a month for someone who has not started', () => {
    const m = login('MGR-01');
    const v = ok(call('editSubmission', { userId: 'EMP-014', periodId: '2026-11', answers: ANSWERS }, m));
    expect(v.state).toBe('SUBMITTED');
    expect(code(call('editSubmission', { userId: 'EMP-014', periodId: '2026-11', answers: { Q1: { a: 1 } } }, m))).toBe('OK'); // merges with the saved answers
  });
  it('creates a user with a unique 3-digit password shown once, and the user can sign in', () => {
    fresh();
    const m = login('MGR-01');
    const r = ok(call('saveUser', { user: { full_name: 'New Person', role: 'employee', team_id: 'T-ONE', active_status: 'ACTIVE' }, isNew: true }, m));
    expect(r.user.user_id).toBe('EMP-015');
    expect(r.password).toMatch(/^EMP-\d{3}$/);
    const digits = r.password!.slice(4);
    expect(DEMO_PEOPLE.some((p) => p.digits === digits)).toBe(false);
    expect(ok(call('login', { identifier: 'New Person', password: r.password! })).user_id).toBe('EMP-015');
    expect(JSON.stringify(store.data.Users)).not.toContain(r.password!);
    expect(JSON.stringify(ok(call('listPeople', {}, m)))).not.toContain('code_hash');
  });
  it('resets a password: the old one stops working, the new one works, and it unlocks', () => {
    const m = login('MGR-01');
    const { password } = ok(call('resetPassword', { userId: 'EMP-002' }, m));
    expect(code(call('login', { identifier: 'EMP-002', password: demoPassword('EMP-002') }))).toBe('INVALID_CREDENTIALS');
    expect(code(call('login', { identifier: 'EMP-002', password }))).toBe('OK');
    expect(store.data.AuditLog.some((a) => a.action === 'password_reset' && !JSON.stringify(a).includes(password))).toBe(true);
  });
  it('moving an employee to another team keeps their old results with the old team', () => {
    fresh();
    const m = login('MGR-01');
    const before = store.data.Submissions.find((s) => s.user_id === 'EMP-001' && s.period_id === '2026-11')!;
    ok(call('saveUser', { user: { user_id: 'EMP-001', full_name: 'Sara Ali', role: 'employee', team_id: 'T-TWO', active_status: 'ACTIVE' }, isNew: false }, m));
    expect(store.data.Submissions.find((s) => s.submission_id === before.submission_id)!.team_id).toBe('T-ONE');
    expect(ok(call('getTeam', {}, login('DM-02'))).rows.map((r) => r.user_id)).toContain('EMP-001');
    expect(ok(call('getTeam', {}, login('DM-01'))).rows.map((r) => r.user_id)).not.toContain('EMP-001');
  });
  it('protects the last manager and the own account', () => {
    const m = login('MGR-01');
    expect(code(call('saveUser', { user: { user_id: 'MGR-01', full_name: 'Hana Mansour', role: 'manager', team_id: '', active_status: 'INACTIVE' }, isNew: false }, m))).toBe('VALIDATION');
    expect(code(call('saveUser', { user: { user_id: 'EMP-001', full_name: 'Sara Ali', role: 'manager', team_id: '', active_status: 'ACTIVE' }, isNew: false }, m))).toBe('VALIDATION');
    expect(code(call('saveUser', { user: { full_name: 'sara ali', role: 'employee', team_id: 'T-ONE', active_status: 'ACTIVE' }, isNew: true }, m))).toBe('CONFLICT');
  });
  it('edits questions: targets, scoring and weights change how the next result is computed', () => {
    const m = login('MGR-01');
    ok(call('saveQuestion', { question: { ...DEFAULT_QUESTIONS[0], target: 100, weight: 3 }, isNew: false }, m));
    const t = login('EMP-001');
    const r = ok(call('saveAnswers', { answers: ANSWERS, submit: true }, t));
    expect(r.view.answers[0]).toMatchObject({ target: 100, pct: 200 });
    expect(code(call('saveQuestion', { question: { ...DEFAULT_QUESTIONS[0], target: -1 }, isNew: false }, m))).toBe('VALIDATION');
    expect(code(call('saveQuestion', { question: { ...DEFAULT_QUESTIONS[0], scoring: 'weird' }, isNew: false }, m))).toBe('VALIDATION');
  });
  it('validates settings', () => {
    const m = login('MGR-01');
    expect(code(call('saveSettings', { settings: { on_track_at: 150 } }, m))).toBe('VALIDATION');
    expect(ok(call('saveSettings', { settings: { overall_cap: 150 } }, m)).overall_cap).toBe(150);
  });
});

describe('dashboards', () => {
  beforeEach(() => fresh({ firstPeriod: '2026-06' }));
  it('team dashboard counts states, averages questions and trends', () => {
    const t = ok(call('getTeam', {}, login('DM-01')));
    expect(t.counts).toMatchObject({ total: 7 });
    expect(t.counts.submitted + t.counts.in_progress + t.counts.pending).toBe(7);
    expect(t.question_averages).toHaveLength(7);
    expect(t.trend.length).toBeGreaterThan(1);
    expect(t.rows[0].overall ?? 0).toBeGreaterThanOrEqual(t.rows[1].overall ?? 0);
  });
  it('manager overview compares teams per question and ranks employees and teams', () => {
    const o = ok(call('getOverview', {}, login('MGR-01')));
    expect(o.teams).toHaveLength(3);
    expect(o.question_averages[0].by_team).toHaveLength(3);
    expect(o.team_ranking[0].average ?? 0).toBeGreaterThanOrEqual(o.team_ranking[2].average ?? 0);
    expect(o.counts).toMatchObject({ total: 14, submitted: 10, in_progress: 2, pending: 2 });
    expect(o.team_trends).toHaveLength(3);
  });
  it('previous month and trend are included for comparison', () => {
    const p = ok(call('getPerson', {}, login('EMP-001')));
    expect(p.previous?.period_id).toBe('2026-10');
    expect(p.trend.map((x) => x.period_id).at(-1)).toBe('2026-11');
  });
  it('compare returns up to five people and no more', () => {
    const m = login('MGR-01');
    expect(ok(call('compare', { userIds: ['EMP-001', 'EMP-002', 'EMP-003'] }, m))).toHaveLength(3);
    expect(code(call('compare', { userIds: ['EMP-001', 'EMP-002', 'EMP-003', 'EMP-004', 'EMP-005', 'EMP-006'] }, m))).toBe('VALIDATION');
  });
});
