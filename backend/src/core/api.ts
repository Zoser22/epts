import { can, permissionsFor, type Permission } from '../../../config/permissions';
import { requireVisible, teamsOfDm } from './access';
import {
  assertLoginAllowed,
  assertSessionRate,
  clearLoginFailures,
  createSession,
  endSession,
  freeDigits,
  hashSecret,
  normalizeCode,
  passwordFor,
  RATE,
  readSession,
  recordLoginFailure,
  verifySecret,
  type Session,
} from './auth';
import { ApiError, fail } from './errors';
import { allPeriods, currentPeriodId, periodIds, periodInfo, periodLabel, periodStatus } from './periods';
import type { Ctx } from './ports';
import { average } from './scoring';
import { settingRows } from './settings';
import {
  activeQuestions,
  addNoteRow,
  audit,
  buildView,
  employees,
  loadData,
  lockedReason,
  memberRow,
  nowIso,
  personData,
  publicUser,
  questionnaire,
  saveSubmission,
  subId,
  teamOf,
  trendFor,
  userOf,
  writeAnswers,
  type Data,
} from './service';
import type {
  ActionName,
  AnswerInput,
  ApiResponse,
  AppSettings,
  ExportRow,
  OverviewData,
  PeriodStatus,
  QuestionAverage,
  QuestionRecord,
  Role,
  SessionInfo,
  SubmissionView,
  TeamData,
  TeamRecord,
  TeamSummary,
  UserRecord,
} from './types';
import { LIMITS, asObject, int, num, oneOf, periodId as periodParam, str, userId as userParam, type Obj } from './validation';

type Handler = (ctx: Ctx, p: Obj, me: UserRecord, token: unknown) => unknown;
interface Def {
  /** 'public' needs no sign-in, 'any' needs any signed-in user, otherwise the permission is checked. */
  access: 'public' | 'any' | Permission;
  run: Handler;
}

const INVALID = 'Invalid ID or password';
const DUMMY_HASH = 'v1$1$00$00';

// ---- helpers -----------------------------------------------------------------

function sessionInfo(ctx: Ctx, d: Data, me: UserRecord): SessionInfo {
  return {
    user_id: me.user_id,
    name: me.full_name,
    role: me.role,
    team_id: me.team_id,
    team_name: teamOf(d, me.team_id)?.team_name ?? '',
    permissions: permissionsFor(me.role),
    current_period: periodInfo(ctx.store, ctx.platform, d.settings, currentPeriodId(ctx.platform, d.settings)),
    settings: d.settings,
  };
}

/** The requested month, or the current one. Must be a month that exists. */
function period(ctx: Ctx, d: Data, p: Obj): string {
  if (p.periodId === undefined || p.periodId === null || p.periodId === '') return currentPeriodId(ctx.platform, d.settings);
  const id = periodParam(p);
  if (!periodIds(ctx.platform, d.settings).includes(id)) fail('VALIDATION', 'That month is not available', { periodId: 'Not available' });
  return id;
}

function counts(rows: { state: string }[]) {
  return {
    total: rows.length,
    submitted: rows.filter((r) => r.state === 'SUBMITTED').length,
    in_progress: rows.filter((r) => r.state === 'IN_PROGRESS').length,
    pending: rows.filter((r) => r.state === 'PENDING').length,
  };
}

function questionAverages(d: Data, views: SubmissionView[], byTeam: boolean): QuestionAverage[] {
  const sub = views.filter((v) => v.state === 'SUBMITTED');
  return activeQuestions(d).map((q) => {
    const pcts = (list: SubmissionView[]) => average(list.map((v) => v.answers.find((a) => a.question_id === q.question_id)?.pct ?? null));
    return {
      question_id: q.question_id,
      text_en: q.text_en,
      target: q.target,
      average_pct: pcts(sub),
      ...(byTeam ? { by_team: d.teams.filter((t) => t.active_status === 'ACTIVE').map((t) => ({ team_id: t.team_id, team_name: t.team_name, average_pct: pcts(sub.filter((v) => v.team_id === t.team_id)) })) } : {}),
    };
  });
}

function teamSummary(d: Data, t: TeamRecord, periodId: string): TeamSummary {
  const members = employees(d).filter((u) => u.team_id === t.team_id);
  const rows = members.map((u) => memberRow(d, u, periodId));
  return { team_id: t.team_id, team_name: t.team_name, dm_name: userOf(d, t.dm_user_id)?.full_name ?? '', members: members.length, submitted: rows.filter((r) => r.state === 'SUBMITTED').length, average: average(rows.map((r) => r.overall)) };
}

function pickTeam(d: Data, me: UserRecord, p: Obj): TeamRecord {
  const mine = me.role === 'dm' ? teamsOfDm(d, me) : d.teams.filter((t) => t.active_status === 'ACTIVE');
  const wanted = typeof p.teamId === 'string' && p.teamId ? p.teamId : mine[0]?.team_id;
  const team = mine.find((t) => t.team_id === wanted);
  if (!team) fail('NOT_FOUND', 'Team not found');
  return team as TeamRecord;
}

function teamTrend(d: Data, members: UserRecord[], endPeriod: string) {
  const per = members.map((u) => trendFor(d, u, endPeriod, 6));
  return (per[0] ?? []).map((pt, i) => ({ period_id: pt.period_id, overall: average(per.map((t) => t[i]?.overall ?? null)) }));
}

const answerSummary = (v: SubmissionView) => ({ overall: v.overall, answers: Object.fromEntries(v.answers.map((a) => [a.question_id, a.value_b === null ? a.value : [a.value, a.value_b]])) });

function parseAnswers(raw: unknown): AnswerInput {
  const o = asObject(raw, 'answers');
  const out: AnswerInput = {};
  for (const [k, v] of Object.entries(o)) {
    const item = asObject(v, k);
    out[k] = item.b === undefined ? { a: item.a as number } : { a: item.a as number, b: item.b as number };
  }
  return out;
}

function nextNumber(ids: string[], pad: number): string {
  const max = ids.reduce((m, id) => Math.max(m, Number(id.replace(/\D/g, '')) || 0), 0) + 1;
  return String(max).padStart(pad, '0');
}

function targetEmployee(d: Data, id: string): UserRecord {
  const u = userOf(d, id);
  if (!u || u.role !== 'employee') fail('NOT_FOUND', 'Employee not found');
  return u as UserRecord;
}

function activeManagers(d: Data) {
  return d.users.filter((u) => u.role === 'manager' && u.active_status === 'ACTIVE');
}

// ---- actions -----------------------------------------------------------------

const actions: Record<ActionName, Def> = {
  login: {
    access: 'public',
    run: (ctx) => {
      throw new Error('handled in handleRequest');
    },
  },
  logout: {
    access: 'any',
    run: (ctx, _p, _me, token) => {
      endSession(ctx, token);
      return { done: true };
    },
  },
  getSession: { access: 'any', run: (ctx, _p, me) => sessionInfo(ctx, loadData(ctx), me) },
  listPeriods: { access: 'any', run: (ctx) => allPeriods(ctx.store, ctx.platform, loadData(ctx).settings) },

  getPerson: {
    access: 'any',
    run: (ctx, p, me) => {
      const d = loadData(ctx);
      const id = p.userId === undefined || p.userId === '' ? me.user_id : userParam(p);
      const target = requireVisible(d, me, userOf(d, id));
      if (target.role !== 'employee') fail('NOT_FOUND', 'Person not found');
      return personData(ctx, d, target, period(ctx, d, p), me.user_id === target.user_id && me.role === 'employee');
    },
  },
  getQuestionnaire: {
    access: 'self:submit',
    run: (ctx, p, me) => {
      const d = loadData(ctx);
      return questionnaire(ctx, d, me, period(ctx, d, p));
    },
  },
  saveAnswers: {
    access: 'self:submit',
    run: (ctx, p, me) =>
      ctx.platform.withLock(() => {
        const d = loadData(ctx);
        const periodId = period(ctx, d, p);
        const submit = p.submit === true;
        const reason = lockedReason(ctx, d, me.user_id, periodId);
        if (reason) fail('PERIOD_CLOSED', reason);
        writeAnswers(ctx, d, me, periodId, parseAnswers(p.answers), { complete: submit });
        saveSubmission(ctx, d, me, periodId, submit ? { status: 'SUBMITTED', reopened: 'NO', submitted_at: nowIso(ctx) } : { status: 'DRAFT' });
        if (submit) audit(ctx, me.user_id, 'submit', subId(me.user_id, periodId));
        return questionnaire(ctx, d, me, periodId);
      }),
  },

  getTeam: {
    access: 'team:view',
    run: (ctx, p, me) => {
      const d = loadData(ctx);
      const team = pickTeam(d, me, p);
      const periodId = period(ctx, d, p);
      const members = employees(d).filter((u) => u.team_id === team.team_id);
      const rows = members.map((u) => memberRow(d, u, periodId)).sort((a, b) => (b.overall ?? -1) - (a.overall ?? -1) || a.full_name.localeCompare(b.full_name));
      const out: TeamData = {
        team: { team_id: team.team_id, team_name: team.team_name, dm_name: userOf(d, team.dm_user_id)?.full_name ?? '' },
        period: periodInfo(ctx.store, ctx.platform, d.settings, periodId),
        counts: counts(rows),
        average: average(rows.map((r) => r.overall)),
        rows,
        question_averages: questionAverages(d, members.map((u) => buildView(d, u, periodId)), false),
        trend: teamTrend(d, members, periodId),
      };
      return out;
    },
  },
  compare: {
    access: 'team:view',
    run: (ctx, p, me) => {
      const d = loadData(ctx);
      if (!Array.isArray(p.userIds) || p.userIds.length < 1 || p.userIds.length > 5) fail('VALIDATION', 'Pick 1 to 5 people');
      const periodId = period(ctx, d, p);
      return (p.userIds as unknown[]).map((v) => {
        const target = requireVisible(d, me, userOf(d, userParam({ v }, 'v')));
        return buildView(d, target, periodId);
      });
    },
  },
  exportReport: {
    access: 'team:view',
    run: (ctx, p, me) => {
      const d = loadData(ctx);
      const periodId = period(ctx, d, p);
      const team = me.role === 'dm' || p.teamId ? pickTeam(d, me, p) : null;
      const out: ExportRow[] = [];
      for (const u of employees(d).filter((x) => !team || x.team_id === team.team_id)) {
        const v = buildView(d, u, periodId);
        for (const a of v.answers) {
          const q = d.questions.find((x) => x.question_id === a.question_id);
          out.push({ user_id: u.user_id, full_name: u.full_name, team_name: v.team_name, period_id: periodId, question: q?.text_en ?? a.question_id, value: a.value, value_b: a.value_b, target: a.target, pct: a.pct, overall: v.overall, state: v.state });
        }
        if (!v.answers.length) out.push({ user_id: u.user_id, full_name: u.full_name, team_name: v.team_name, period_id: periodId, question: '', value: null, value_b: null, target: 0, pct: null, overall: null, state: v.state });
      }
      return out;
    },
  },
  addNote: {
    access: 'notes:write',
    run: (ctx, p, me) => {
      const d = loadData(ctx);
      const target = requireVisible(d, me, userOf(d, userParam(p)));
      const periodId = period(ctx, d, p);
      const text = str(p, 'text', { max: 500 });
      const n = addNoteRow(ctx, me, target.user_id, periodId, 'note', text);
      return { note_id: n.note_id, author_name: me.full_name, author_role: me.role, type: n.type, text: n.text, created_at: n.created_at, period_id: periodId };
    },
  },

  getOverview: {
    access: 'company:view',
    run: (ctx, p) => {
      const d = loadData(ctx);
      const periodId = period(ctx, d, p);
      const emps = employees(d);
      const rows = emps.map((u) => memberRow(d, u, periodId));
      const views = emps.map((u) => buildView(d, u, periodId));
      const teams = d.teams.filter((t) => t.active_status === 'ACTIVE').map((t) => teamSummary(d, t, periodId));
      const out: OverviewData = {
        period: periodInfo(ctx.store, ctx.platform, d.settings, periodId),
        counts: counts(rows),
        average: average(rows.map((r) => r.overall)),
        teams,
        team_ranking: [...teams].sort((a, b) => (b.average ?? -1) - (a.average ?? -1)),
        employee_ranking: [...rows].sort((a, b) => (b.overall ?? -1) - (a.overall ?? -1) || a.full_name.localeCompare(b.full_name)),
        question_averages: questionAverages(d, views, true),
        team_trends: d.teams.filter((t) => t.active_status === 'ACTIVE').map((t) => ({ team_id: t.team_id, team_name: t.team_name, points: teamTrend(d, emps.filter((u) => u.team_id === t.team_id), periodId) })),
        accounts: { users: d.users.length, locked: d.users.filter((u) => u.locked === 'YES').length, inactive: d.users.filter((u) => u.active_status === 'INACTIVE').length },
        recent_audit: ctx.store.list('AuditLog').slice(-8).reverse(),
      };
      return out;
    },
  },
  listTeams: {
    access: 'teams:manage',
    run: (ctx) => {
      const d = loadData(ctx);
      const cur = currentPeriodId(ctx.platform, d.settings);
      return d.teams.map((t) => teamSummary(d, t, cur));
    },
  },
  saveTeam: {
    access: 'teams:manage',
    run: (ctx, p, me) =>
      ctx.platform.withLock(() => {
        const d = loadData(ctx);
        const t = asObject(p.team, 'team');
        const isNew = p.isNew === true;
        const prev = isNew ? undefined : teamOf(d, str(t, 'team_id', { max: 20 }));
        if (!isNew && !prev) fail('NOT_FOUND', 'Team not found');
        const name = str(t, 'team_name', { max: 60 });
        if (d.teams.some((x) => x.team_id !== prev?.team_id && x.team_name.toLowerCase() === name.toLowerCase())) fail('CONFLICT', 'A team with this name already exists', { team_name: 'Already exists' });
        const dm = userOf(d, str(t, 'dm_user_id', { max: 20 }));
        if (!dm || dm.role !== 'dm' || dm.active_status !== 'ACTIVE') fail('VALIDATION', 'Pick an active District Manager', { dm_user_id: 'Pick a District Manager' });
        const team: TeamRecord = { team_id: prev?.team_id ?? `T-${nextNumber(d.teams.map((x) => x.team_id), 2)}`, team_name: name, dm_user_id: dm!.user_id, active_status: t.active_status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE' };
        ctx.store.upsert('Teams', [team]);
        const changed: UserRecord[] = [{ ...dm!, team_id: team.team_id }];
        if (prev && prev.dm_user_id !== team.dm_user_id) {
          const old = userOf(d, prev.dm_user_id);
          if (old && old.team_id === team.team_id) changed.push({ ...old, team_id: '' });
        }
        ctx.store.upsert('Users', changed);
        audit(ctx, me.user_id, isNew ? 'team_create' : 'team_update', team.team_id, prev ?? '', team);
        return team;
      }),
  },
  listPeople: {
    access: 'users:manage',
    run: (ctx, p) => {
      const d = loadData(ctx);
      const periodId = period(ctx, d, p);
      return d.users
        .map((u) => {
          const v = u.role === 'employee' ? buildView(d, u, periodId) : null;
          return { ...publicUser(d, u), state: v?.state ?? 'PENDING', overall: v?.overall ?? null };
        })
        .sort((a, b) => a.role.localeCompare(b.role) || a.user_id.localeCompare(b.user_id));
    },
  },
  saveUser: {
    access: 'users:manage',
    run: (ctx, p, me) =>
      ctx.platform.withLock(() => {
        const d = loadData(ctx);
        const u = asObject(p.user, 'user');
        const isNew = p.isNew === true;
        const role = oneOf(u, 'role', ['employee', 'dm', 'manager'] as const) as Role;
        const name = str(u, 'full_name', { max: LIMITS.nameMax });
        const status = u.active_status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';
        const prev = isNew ? undefined : userOf(d, str(u, 'user_id', { max: 20 }).toUpperCase());
        if (!isNew && !prev) fail('NOT_FOUND', 'User not found');
        if (d.users.some((x) => x.user_id !== prev?.user_id && x.full_name.toLowerCase() === name.toLowerCase())) fail('CONFLICT', 'Another person already has this name', { full_name: 'Already exists' });
        let team = '';
        if (role === 'employee') {
          team = str(u, 'team_id', { max: 20 });
          if (!teamOf(d, team)) fail('VALIDATION', 'Pick a team', { team_id: 'Pick a team' });
        } else if (role === 'dm') team = prev?.team_id ?? '';
        if (prev && prev.user_id === me.user_id && (role !== 'manager' || status !== 'ACTIVE')) fail('VALIDATION', 'You cannot demote or deactivate your own account');
        if (prev && prev.role === 'manager' && (role !== 'manager' || status !== 'ACTIVE') && activeManagers(d).length <= 1) fail('VALIDATION', 'There must be at least one active manager');
        const prefix = { employee: 'EMP', dm: 'DM', manager: 'MGR' }[role];
        const id = prev?.user_id ?? `${prefix}-${nextNumber(d.users.filter((x) => x.user_id.startsWith(prefix + '-')).map((x) => x.user_id), role === 'employee' ? 3 : 2)}`;
        if (prev && prev.role !== role) fail('VALIDATION', 'Role cannot be changed. Create a new account instead', { role: 'Cannot change' });
        let password: string | undefined;
        let hash = prev?.code_hash ?? '';
        if (isNew) {
          password = passwordFor(id, freeDigits(ctx, d.users));
          hash = hashSecret(ctx.platform, normalizeCode(password));
        }
        const rec: UserRecord = { user_id: id, full_name: name, role, team_id: team, code_hash: hash, active_status: status, locked: prev?.locked ?? 'NO', last_login: prev?.last_login ?? '' };
        ctx.store.upsert('Users', [rec]);
        d.users = [...d.users.filter((x) => x.user_id !== id), rec];
        audit(ctx, me.user_id, isNew ? 'user_create' : 'user_update', id, prev ? { name: prev.full_name, team: prev.team_id, status: prev.active_status } : '', { name, team, status });
        return { user: publicUser(d, rec), ...(password ? { password } : {}) };
      }),
  },
  resetPassword: {
    access: 'users:manage',
    run: (ctx, p, me) =>
      ctx.platform.withLock(() => {
        const d = loadData(ctx);
        const u = userOf(d, userParam(p));
        if (!u) fail('NOT_FOUND', 'User not found');
        const password = passwordFor(u!.user_id, freeDigits(ctx, d.users));
        ctx.store.upsert('Users', [{ ...u!, code_hash: hashSecret(ctx.platform, normalizeCode(password)), locked: 'NO' }]);
        audit(ctx, me.user_id, 'password_reset', u!.user_id);
        return { password };
      }),
  },
  unlockUser: {
    access: 'users:manage',
    run: (ctx, p, me) =>
      ctx.platform.withLock(() => {
        const d = loadData(ctx);
        const u = userOf(d, userParam(p));
        if (!u) fail('NOT_FOUND', 'User not found');
        ctx.store.upsert('Users', [{ ...u!, locked: 'NO' }]);
        ctx.platform.cache.remove(`lock:u:${u!.user_id}`);
        ctx.platform.cache.remove(`hard:u:${u!.user_id}`);
        audit(ctx, me.user_id, 'unlock', u!.user_id);
        return { done: true };
      }),
  },
  listQuestions: { access: 'questions:manage', run: (ctx) => loadData(ctx).questions.sort((a, b) => a.sort_order - b.sort_order) },
  saveQuestion: {
    access: 'questions:manage',
    run: (ctx, p, me) =>
      ctx.platform.withLock(() => {
        const d = loadData(ctx);
        const q = asObject(p.question, 'question');
        const isNew = p.isNew === true;
        const prev = isNew ? undefined : d.questions.find((x) => x.question_id === str(q, 'question_id', { max: 10 }));
        if (!isNew && !prev) fail('NOT_FOUND', 'Question not found');
        const inputType = oneOf(q, 'input_type', ['single', 'ab'] as const);
        const rec: QuestionRecord = {
          question_id: prev?.question_id ?? `Q${nextNumber(d.questions.map((x) => x.question_id), 1)}`,
          text_en: str(q, 'text_en', { max: 80 }),
          hint: str(q, 'hint', { max: 200, required: false }),
          input_type: inputType,
          label_a: str(q, 'label_a', { max: 40, required: false }),
          label_b: str(q, 'label_b', { max: 40, required: false }),
          target: num(q, 'target', 0, LIMITS.maxTarget),
          target_b: inputType === 'ab' ? num(q, 'target_b', 0, LIMITS.maxTarget) : 0,
          scoring: oneOf(q, 'scoring', ['ratio', 'capped', 'exact'] as const),
          weight: num(q, 'weight', 0, 100),
          sort_order: int(q, 'sort_order', 0, 999),
          active_status: q.active_status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
        };
        ctx.store.upsert('Questions', [rec]);
        audit(ctx, me.user_id, isNew ? 'question_create' : 'question_update', rec.question_id, prev ?? '', rec);
        return rec;
      }),
  },
  setPeriodStatus: {
    access: 'periods:manage',
    run: (ctx, p, me) =>
      ctx.platform.withLock(() => {
        const d = loadData(ctx);
        const id = period(ctx, d, { periodId: p.periodId });
        const status = oneOf(p, 'status', ['OPEN', 'CLOSED'] as const) as PeriodStatus;
        const before = periodStatus(ctx.store, id);
        ctx.store.upsert('Periods', [{ period_id: id, status, closed_by: status === 'CLOSED' ? me.user_id : '', closed_at: status === 'CLOSED' ? nowIso(ctx) : '' }]);
        audit(ctx, me.user_id, 'period_status', id, before, status);
        return periodInfo(ctx.store, ctx.platform, d.settings, id);
      }),
  },
  reopenSubmission: {
    access: 'submissions:reopen',
    run: (ctx, p, me) =>
      ctx.platform.withLock(() => {
        const d = loadData(ctx);
        const target = targetEmployee(d, userParam(p));
        const periodId = period(ctx, d, p);
        const before = buildView(d, target, periodId);
        saveSubmission(ctx, d, target, periodId, { status: 'DRAFT', reopened: 'YES', submitted_at: '', edited_by: me.user_id });
        const note = str(p, 'note', { max: 300, required: false });
        addNoteRow(ctx, me, target.user_id, periodId, 'reopen', note || 'Reopened by manager');
        audit(ctx, me.user_id, 'reopen', subId(target.user_id, periodId), { state: before.state, overall: before.overall }, { state: 'IN_PROGRESS' });
        return buildView(d, target, periodId);
      }),
  },
  editSubmission: {
    access: 'submissions:edit',
    run: (ctx, p, me) =>
      ctx.platform.withLock(() => {
        const d = loadData(ctx);
        const target = targetEmployee(d, userParam(p));
        const periodId = period(ctx, d, p);
        const before = buildView(d, target, periodId);
        const prev = d.submissions.find((s) => s.submission_id === subId(target.user_id, periodId));
        writeAnswers(ctx, d, target, periodId, parseAnswers(p.answers), { complete: true });
        saveSubmission(ctx, d, target, periodId, { status: 'SUBMITTED', reopened: 'NO', submitted_at: prev?.submitted_at || nowIso(ctx), edited_by: me.user_id });
        const after = buildView(d, target, periodId);
        audit(ctx, me.user_id, 'edit_submission', subId(target.user_id, periodId), answerSummary(before), answerSummary(after));
        const note = str(p, 'note', { max: 300, required: false });
        addNoteRow(ctx, me, target.user_id, periodId, 'edit', note || 'Edited by manager');
        return after;
      }),
  },
  listAudit: {
    access: 'audit:view',
    run: (ctx, p) => {
      const limit = p.limit === undefined ? 100 : int(p, 'limit', 1, 500);
      return ctx.store.list('AuditLog').slice(-limit).reverse();
    },
  },
  getSettings: { access: 'settings:manage', run: (ctx) => loadData(ctx).settings },
  saveSettings: {
    access: 'settings:manage',
    run: (ctx, p, me) =>
      ctx.platform.withLock(() => {
        const d = loadData(ctx);
        const s = asObject(p.settings, 'settings');
        const next: AppSettings = {
          ...d.settings,
          overall_cap: s.overall_cap === undefined ? d.settings.overall_cap : num(s, 'overall_cap', 100, 1000),
          achieved_at: s.achieved_at === undefined ? d.settings.achieved_at : num(s, 'achieved_at', 1, 1000),
          on_track_at: s.on_track_at === undefined ? d.settings.on_track_at : num(s, 'on_track_at', 1, 1000),
          show_rank_to_employee: s.show_rank_to_employee === undefined ? d.settings.show_rank_to_employee : s.show_rank_to_employee === true,
        };
        if (next.on_track_at > next.achieved_at) fail('VALIDATION', 'On track must be lower than Achieved', { on_track_at: 'Must be lower than Achieved' });
        ctx.store.upsert('Settings', settingRows(next));
        audit(ctx, me.user_id, 'settings', 'settings', d.settings, next);
        return next;
      }),
  },
};

// ---- login (the only action without a session) -------------------------------

function login(ctx: Ctx, p: Obj) {
  const { platform } = ctx;
  const identifier = str(p, 'identifier', { max: 80 }).replace(/\s+/g, ' ');
  const password = str(p, 'password', { max: LIMITS.passwordMax, trim: false });
  const users = ctx.store.list('Users');
  const byId = users.find((u) => u.user_id === identifier.toUpperCase());
  const byName = users.filter((u) => u.full_name.toLowerCase() === identifier.toLowerCase());
  const user = byId ?? (byName.length === 1 ? byName[0] : undefined);
  const identity = user ? `u:${user.user_id}` : `unk:${platform.sha256Hex(identifier.toLowerCase()).slice(0, 16)}`;
  assertLoginAllowed(platform, identity);
  if (user?.locked === 'YES') fail('LOCKED', 'This account is locked after too many wrong attempts. Please contact your manager');
  // Always run the hash, even for unknown users, so timing doesn't reveal which IDs exist.
  const ok = verifySecret(platform, normalizeCode(password), user?.code_hash ?? DUMMY_HASH) && user?.active_status === 'ACTIVE';
  if (!ok || !user) {
    recordLoginFailure(platform, identity);
    if (user) {
      const key = `hard:${identity}`;
      const n = Number(platform.cache.get(key) || '0') + 1;
      platform.cache.put(key, String(n), 6 * 60 * 60);
      if (n >= RATE.hardLockFailures) {
        ctx.store.upsert('Users', [{ ...user, locked: 'YES' }]);
        audit(ctx, user.user_id, 'account_locked', user.user_id, '', `${n} wrong passwords`);
      }
    }
    fail('INVALID_CREDENTIALS', INVALID);
  }
  clearLoginFailures(platform, identity);
  platform.cache.remove(`hard:${identity}`);
  ctx.store.upsert('Users', [{ ...user!, last_login: nowIso(ctx) }]);
  const token = createSession(ctx, { role: user!.role, user_id: user!.user_id, name: user!.full_name });
  return { token, ...sessionInfo(ctx, loadData(ctx), user!) };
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
    if (action.access === 'public') return { ok: true, data: login(ctx, payload) };

    const session: Session = readSession(ctx, req.token);
    assertSessionRate(ctx.platform, session);
    // Every request re-checks the account, so deactivating or locking someone cuts access at once.
    const me = ctx.store.list('Users').find((u) => u.user_id === session.user_id);
    if (!me || me.active_status !== 'ACTIVE' || me.locked === 'YES' || me.role !== session.role) fail('UNAUTHENTICATED', 'Your account is not active');
    if (action.access !== 'any' && !can(me!.role, action.access)) fail('FORBIDDEN', 'You do not have access to this');
    return { ok: true, data: action.run(ctx, payload, me!, req.token) };
  } catch (e) {
    if (e instanceof ApiError) return { ok: false, error: { code: e.code, message: e.message, ...(e.fields ? { fields: e.fields } : {}) } };
    console.error(e);
    return { ok: false, error: { code: 'INTERNAL', message: 'Something went wrong. Please try again' } };
  }
}

export { periodLabel };
