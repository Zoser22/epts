import { Q } from '../../../config/questions';
import { fail } from './errors';
import { currentPeriodId, periodIds, periodInfo, periodStatus, shiftPeriod } from './periods';
import type { Ctx } from './ports';
import { average, countedPct, overallPct, scoreQuestion, softWarnings, statusFor } from './scoring';
import { loadSettings } from './settings';
import type {
  AnswerInput,
  AnswerRecord,
  AnswerView,
  AppSettings,
  AuditRecord,
  MemberRow,
  NoteRecord,
  NoteView,
  PersonData,
  PublicUser,
  QuestionnaireData,
  QuestionRecord,
  QuestionView,
  Rank,
  SubmissionRecord,
  SubmissionState,
  SubmissionView,
  TeamRecord,
  TrendPoint,
  UserRecord,
} from './types';
import { LIMITS } from './validation';

/** Everything one request needs, read once. Sheets are small, so this is cheap. */
export interface Data {
  users: UserRecord[];
  teams: TeamRecord[];
  questions: QuestionRecord[];
  submissions: SubmissionRecord[];
  answers: AnswerRecord[];
  settings: AppSettings;
}

export function loadData(ctx: Ctx): Data {
  const s = ctx.store;
  // Tables are read on first use, so a request that never touches Answers never reads that sheet.
  const memo = <T,>(f: () => T) => {
    let v: T | undefined;
    const get = () => (v === undefined ? (v = f()) : v);
    return Object.assign(get, { set: (x: T) => { v = x; } });
  };
  const users = memo(() => s.list('Users')), teams = memo(() => s.list('Teams')), questions = memo(() => s.list('Questions'));
  const submissions = memo(() => s.list('Submissions')), answers = memo(() => s.list('Answers')), settings = memo(() => loadSettings(s));
  return {
    get users() { return users(); },
    set users(v) { users.set(v); },
    get teams() { return teams(); },
    set teams(v) { teams.set(v); },
    get questions() { return questions(); },
    set questions(v) { questions.set(v); },
    get submissions() { return submissions(); },
    set submissions(v) { submissions.set(v); },
    get answers() { return answers(); },
    set answers(v) { answers.set(v); },
    get settings() { return settings(); },
    set settings(v) { settings.set(v); },
  };
}

export const subId = (userId: string, periodId: string) => `${userId}|${periodId}`;
export const nowIso = (ctx: Ctx) => ctx.platform.now().toISOString();

export const activeQuestions = (d: Data): QuestionRecord[] => d.questions.filter((q) => q.active_status === 'ACTIVE').sort((a, b) => a.sort_order - b.sort_order);
export const teamOf = (d: Data, id: string): TeamRecord | undefined => d.teams.find((t) => t.team_id === id);
export const userOf = (d: Data, id: string): UserRecord | undefined => d.users.find((u) => u.user_id === id);
export const employees = (d: Data): UserRecord[] => d.users.filter((u) => u.role === 'employee' && u.active_status === 'ACTIVE');

export function publicUser(d: Data, u: UserRecord): PublicUser {
  return { user_id: u.user_id, full_name: u.full_name, role: u.role, team_id: u.team_id, team_name: teamOf(d, u.team_id)?.team_name ?? '', active_status: u.active_status, locked: u.locked === 'YES' };
}

export const questionView = (q: QuestionRecord): QuestionView => ({
  question_id: q.question_id, text_en: q.text_en, hint: q.hint, input_type: q.input_type, label_a: q.label_a, label_b: q.label_b, target: q.target, target_b: q.target_b, scoring: q.scoring, weight: q.weight,
});

export function stateOf(sub: SubmissionRecord | undefined): SubmissionState {
  if (!sub) return 'PENDING';
  return sub.status === 'SUBMITTED' ? 'SUBMITTED' : 'IN_PROGRESS';
}

/** Builds what a screen shows for one person and one month. */
export function buildView(d: Data, user: UserRecord, periodId: string): SubmissionView {
  const sub = d.submissions.find((s) => s.submission_id === subId(user.user_id, periodId));
  const state = stateOf(sub);
  const rows = new Map(d.answers.filter((a) => a.submission_id === subId(user.user_id, periodId)).map((a) => [a.question_id, a]));
  const cap = d.settings.overall_cap;
  const byId = new Map(d.questions.map((q) => [q.question_id, q]));

  // A submitted month uses the targets saved with it; a month still open uses today's targets.
  const list: { q: QuestionRecord; row?: AnswerRecord }[] =
    state === 'SUBMITTED'
      ? [...rows.values()]
          .map((row) => ({ q: byId.get(row.question_id) ?? ({ question_id: row.question_id, text_en: row.question_id } as QuestionRecord), row }))
          .sort((a, b) => (a.q.sort_order ?? 0) - (b.q.sort_order ?? 0))
      : activeQuestions(d).map((q) => ({ q, row: rows.get(q.question_id) }));

  const answers: AnswerView[] = [];
  const items: { pct: number; weight: number }[] = [];
  const capped: SubmissionView['capped'] = [];
  const values: Record<string, { a: number | null; b: number | null }> = {};
  for (const { q, row } of list) {
    const frozen = state === 'SUBMITTED' && row;
    const rule = frozen
      ? { input_type: q.input_type ?? 'single', scoring: row.scoring_snapshot, target: row.target_snapshot, target_b: row.target_b_snapshot }
      : { input_type: q.input_type, scoring: q.scoring, target: q.target, target_b: q.target_b };
    const weight = frozen ? row.weight_snapshot : q.weight;
    const answered = !!row;
    const sc = answered ? scoreQuestion(rule, row.value, row.value_b) : null;
    values[q.question_id] = { a: answered ? row.value : null, b: answered && rule.input_type === 'ab' ? row.value_b : null };
    answers.push({
      question_id: q.question_id,
      value: answered ? row.value : null,
      value_b: answered && rule.input_type === 'ab' ? row.value_b : null,
      target: rule.target,
      target_b: rule.target_b,
      pct: sc ? sc.pct : null,
      pct_a: sc ? sc.pct_a : null,
      pct_b: sc ? sc.pct_b : null,
      counted_pct: sc ? countedPct(sc.pct, cap) : null,
      flag: sc ? sc.flag : '',
    });
    if (sc) {
      items.push({ pct: sc.pct, weight });
      if (sc.pct > cap) capped.push({ question_id: q.question_id, text_en: q.text_en, pct: sc.pct, counted: cap });
    }
  }
  const submitted = state === 'SUBMITTED';
  const overall = submitted ? overallPct(items, cap) : null;
  return {
    user_id: user.user_id,
    full_name: user.full_name,
    team_id: sub?.team_id || user.team_id,
    team_name: teamOf(d, sub?.team_id || user.team_id)?.team_name ?? '',
    period_id: periodId,
    state,
    reopened: sub?.reopened === 'YES',
    overall,
    status: statusFor(overall, d.settings),
    submitted_at: submitted ? sub!.submitted_at || null : null,
    updated_at: sub?.updated_at || null,
    edited_by: sub?.edited_by ? (userOf(d, sub.edited_by)?.full_name ?? sub.edited_by) : null,
    answers,
    capped: submitted ? capped : [],
    warnings: softWarnings(values, Q),
  };
}

export function trendFor(d: Data, user: UserRecord, endPeriod: string, count: number): TrendPoint[] {
  const out: TrendPoint[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const id = shiftPeriod(endPeriod, -i);
    if (id < d.settings.first_period) continue;
    out.push({ period_id: id, overall: buildView(d, user, id).overall });
  }
  return out;
}

export const memberRow = (d: Data, u: UserRecord, periodId: string): MemberRow => {
  const v = buildView(d, u, periodId);
  return { user_id: u.user_id, full_name: u.full_name, team_id: v.team_id, team_name: v.team_name, state: v.state, overall: v.overall, status: v.status, updated_at: v.updated_at };
};

/** Position inside the person's own team, by overall result. Ties share a position. */
export function rankIn(d: Data, user: UserRecord, periodId: string): Rank | null {
  const mates = employees(d).filter((u) => u.team_id === user.team_id);
  const scores = mates.map((u) => ({ id: u.user_id, overall: buildView(d, u, periodId).overall })).filter((x): x is { id: string; overall: number } => x.overall !== null);
  const mine = scores.find((s) => s.id === user.user_id);
  if (!mine) return null;
  return { position: 1 + scores.filter((s) => s.overall > mine.overall).length, of: scores.length };
}

export function notesFor(d: Data, ctx: Ctx, userId: string, periodId: string): NoteView[] {
  return ctx.store
    .list('Notes')
    .filter((n) => n.about_user_id === userId && n.period_id === periodId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((n) => ({ note_id: n.note_id, author_name: userOf(d, n.author_id)?.full_name ?? n.author_id, author_role: n.author_role, type: n.type, text: n.text, created_at: n.created_at, period_id: n.period_id }));
}

export function personData(ctx: Ctx, d: Data, user: UserRecord, periodId: string, withRank: boolean): PersonData {
  const prev = shiftPeriod(periodId, -1);
  return {
    view: buildView(d, user, periodId),
    previous: prev >= d.settings.first_period ? (() => { const v = buildView(d, user, prev); return v.state === 'SUBMITTED' ? v : null; })() : null,
    trend: trendFor(d, user, periodId, 6),
    periods: periodIds(ctx.platform, d.settings).map((id) => periodInfo(ctx.store, ctx.platform, d.settings, id)),
    questions: activeQuestions(d).map(questionView),
    rank: withRank && d.settings.show_rank_to_employee ? rankIn(d, user, periodId) : null,
    notes: notesFor(d, ctx, user.user_id, periodId),
  };
}

// ---- Writing answers ---------------------------------------------------------

export function lockedReason(ctx: Ctx, d: Data, userId: string, periodId: string): string | null {
  const sub = d.submissions.find((s) => s.submission_id === subId(userId, periodId));
  if (sub?.status === 'SUBMITTED') return 'Submitted. After submitting, only a manager can change your answers.';
  if (sub?.reopened === 'YES') return null;
  if (periodId !== currentPeriodId(ctx.platform, d.settings)) return 'This month is closed for entry. Ask a manager to open it.';
  if (periodStatus(ctx.store, periodId) === 'CLOSED') return 'A manager closed this month for entry.';
  return null;
}

function checkNumber(v: unknown, field: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || !Number.isInteger(v)) fail('VALIDATION', 'Enter a whole number', { [field]: 'Whole number required' });
  if ((v as number) < 0 || (v as number) > LIMITS.maxActual) fail('VALIDATION', `Enter a number between 0 and ${LIMITS.maxActual}`, { [field]: 'Out of range' });
  return v as number;
}

/** Validates the input and writes answer rows for the given user and month. Caller holds the lock. */
export function writeAnswers(ctx: Ctx, d: Data, user: UserRecord, periodId: string, input: AnswerInput, opts: { complete: boolean }): AnswerRecord[] {
  const qs = activeQuestions(d);
  const known = new Set(qs.map((q) => q.question_id));
  for (const k of Object.keys(input)) if (!known.has(k)) fail('VALIDATION', 'Unknown question', { [k]: 'Unknown question' });
  const existing = new Map(d.answers.filter((a) => a.submission_id === subId(user.user_id, periodId)).map((a) => [a.question_id, a]));
  const rows: AnswerRecord[] = [];
  const missing: Record<string, string> = {};
  for (const q of qs) {
    const given = input[q.question_id];
    const prev = existing.get(q.question_id);
    if (!given) {
      if (prev) rows.push(prev);
      else if (opts.complete) missing[q.question_id] = 'Required';
      continue;
    }
    const a = checkNumber(given.a, q.question_id);
    let b = 0;
    if (q.input_type === 'ab') {
      if (given.b === undefined) fail('VALIDATION', 'Both boxes are required', { [q.question_id]: 'Required' });
      b = checkNumber(given.b, q.question_id);
    }
    const sc = scoreQuestion(q, a, b);
    rows.push({
      answer_id: `${user.user_id}|${periodId}|${q.question_id}`,
      submission_id: subId(user.user_id, periodId),
      user_id: user.user_id,
      period_id: periodId,
      question_id: q.question_id,
      value: a,
      value_b: b,
      target_snapshot: q.target,
      target_b_snapshot: q.target_b,
      scoring_snapshot: q.scoring,
      weight_snapshot: q.weight,
      score: sc.pct,
      flag: sc.flag,
    });
  }
  if (Object.keys(missing).length) fail('VALIDATION', 'Please answer every question before submitting', missing);
  ctx.store.upsert('Answers', rows);
  d.answers = [...d.answers.filter((a) => a.submission_id !== subId(user.user_id, periodId)), ...rows];
  return rows;
}

export function saveSubmission(ctx: Ctx, d: Data, user: UserRecord, periodId: string, patch: Partial<SubmissionRecord>): SubmissionRecord {
  const id = subId(user.user_id, periodId);
  const prev = d.submissions.find((s) => s.submission_id === id);
  const now = nowIso(ctx);
  const next: SubmissionRecord = {
    submission_id: id,
    user_id: user.user_id,
    team_id: prev?.team_id || user.team_id,
    period_id: periodId,
    status: 'DRAFT',
    reopened: 'NO',
    overall_score: 0,
    submitted_at: '',
    updated_at: now,
    edited_by: '',
    ...prev,
    ...patch,
  };
  ctx.store.upsert('Submissions', [next]);
  d.submissions = [...d.submissions.filter((s) => s.submission_id !== id), next];
  const v = buildView(d, user, periodId);
  if (v.overall !== null && next.overall_score !== v.overall) {
    next.overall_score = v.overall;
    ctx.store.upsert('Submissions', [next]);
    d.submissions = [...d.submissions.filter((s) => s.submission_id !== id), next];
  }
  return next;
}

export function questionnaire(ctx: Ctx, d: Data, user: UserRecord, periodId: string): QuestionnaireData {
  const reason = lockedReason(ctx, d, user.user_id, periodId);
  return { period: periodInfo(ctx.store, ctx.platform, d.settings, periodId), questions: activeQuestions(d).map(questionView), view: buildView(d, user, periodId), editable: reason === null, locked_reason: reason };
}

// ---- Audit and notes ---------------------------------------------------------

export function audit(ctx: Ctx, actorId: string, action: string, target: string, before: unknown = '', after: unknown = ''): void {
  const s = (v: unknown) => (typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 500);
  const row: AuditRecord = { timestamp: nowIso(ctx), user_id: actorId, action, target, before: s(before), after: s(after) };
  ctx.store.append('AuditLog', [row]);
}

export function addNoteRow(ctx: Ctx, author: UserRecord, aboutUserId: string, periodId: string, type: NoteRecord['type'], text: string): NoteRecord {
  const row: NoteRecord = { note_id: `N-${ctx.platform.randomHex(5)}`, about_user_id: aboutUserId, period_id: periodId, author_id: author.user_id, author_role: author.role, type, text, created_at: nowIso(ctx) };
  ctx.store.append('Notes', [row]);
  return row;
}

export { average };
