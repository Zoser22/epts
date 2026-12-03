import { DEFAULT_QUESTIONS } from '../../config/questions';
import { DEFAULT_SETTINGS } from '../../config/scoring';
import { hashSecret, normalizeCode, passwordFor } from '../src/core/auth';
import type { Platform } from '../src/core/ports';
import { scoreQuestion } from '../src/core/scoring';
import { defaultSettingRows } from '../src/core/settings';
import type { AnswerRecord, Role, SubmissionRecord, UserRecord } from '../src/core/types';
import { emptyData, type MemoryData } from '../src/infra/memoryStore';

/**
 * Demo and test data. The names and codes below are made up and exist only in the mock API, the
 * browser demo and the tests. The real people are in config/roster.ts and never appear here.
 */
export interface DemoPerson { user_id: string; full_name: string; role: Role; team_id: string; digits: string }

export const DEMO_TEAMS = [
  { team_id: 'T-ONE', team_name: 'Team Dalia', dm_user_id: 'DM-01' },
  { team_id: 'T-TWO', team_name: 'Team Amr', dm_user_id: 'DM-02' },
  { team_id: 'T-THREE', team_name: 'Team Walid', dm_user_id: 'DM-03' },
];

const E = (n: number, full_name: string, team_id: string, digits: string): DemoPerson => ({ user_id: `EMP-${String(n).padStart(3, '0')}`, full_name, role: 'employee', team_id, digits });

export const DEMO_PEOPLE: DemoPerson[] = [
  E(1, 'Sara Ali', 'T-ONE', '214'),
  E(2, 'Omar Hassan', 'T-TWO', '358'),
  E(3, 'Mona Adel', 'T-TWO', '471'),
  E(4, 'Youssef Kamal', 'T-ONE', '526'),
  E(5, 'Nour Ibrahim', 'T-ONE', '637'),
  E(6, 'Karim Fathy', 'T-ONE', '742'),
  E(7, 'Laila Samir', 'T-ONE', '853'),
  E(8, 'Tamer Nabil', 'T-THREE', '964'),
  E(9, 'Dina Mostafa', 'T-TWO', '175'),
  E(10, 'Hany Zaki', 'T-ONE', '286'),
  E(11, 'Reem Salah', 'T-THREE', '397'),
  E(12, 'Adel Fouad', 'T-THREE', '418'),
  E(13, 'Salma Wael', 'T-THREE', '529'),
  E(14, 'Ziad Anwar', 'T-ONE', '631'),
  { user_id: 'DM-01', full_name: 'Dalia Hegazy', role: 'dm', team_id: 'T-ONE', digits: '593' },
  { user_id: 'DM-02', full_name: 'Amr Sherif', role: 'dm', team_id: 'T-TWO', digits: '815' },
  { user_id: 'DM-03', full_name: 'Walid Ragab', role: 'dm', team_id: 'T-THREE', digits: '926' },
  { user_id: 'MGR-01', full_name: 'Hana Mansour', role: 'manager', team_id: '', digits: '137' },
  { user_id: 'MGR-02', full_name: 'Tarek Lotfy', role: 'manager', team_id: '', digits: '248' },
  { user_id: 'MGR-03', full_name: 'Mariam Younes', role: 'manager', team_id: '', digits: '359' },
];

export const demoPassword = (user_id: string): string => passwordFor(user_id, DEMO_PEOPLE.find((p) => p.user_id === user_id)!.digits);

/** Fixed "now" for the mock and tests: 3 Dec 2026, so the month being evaluated is November 2026. */
export const DEMO_NOW = new Date('2026-12-03T10:00:00Z');

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

/** Demo history starts in June so the charts have something to show. Tests use the real first month. */
export function buildSeed(p: Platform, opts: { firstPeriod?: string; history?: boolean } = {}): MemoryData {
  p.secrets();
  const data = emptyData();
  const rand = rng(7);
  const first = opts.firstPeriod ?? DEFAULT_SETTINGS.first_period;
  data.Settings = defaultSettingRows().map((r) => (r.key === 'first_period' ? { ...r, value: first } : r));
  data.Questions = structuredClone(DEFAULT_QUESTIONS);
  data.Teams = DEMO_TEAMS.map((t) => ({ ...t, active_status: 'ACTIVE' as const }));
  data.Users = DEMO_PEOPLE.map<UserRecord>((u) => ({
    user_id: u.user_id,
    full_name: u.full_name,
    role: u.role,
    team_id: u.team_id,
    code_hash: hashSecret(p, normalizeCode(passwordFor(u.user_id, u.digits))),
    active_status: 'ACTIVE',
    locked: 'NO',
    last_login: '',
  }));
  if (opts.history === false) return data;

  const periods: string[] = [];
  for (let [y, m] = first.split('-').map(Number); y * 12 + m <= 2026 * 12 + 11; m === 12 ? ((y += 1), (m = 1)) : (m += 1)) periods.push(`${y}-${String(m).padStart(2, '0')}`);
  const skill = [0.95, 1.05, 0.88, 0.8, 1.1, 0.9, 1.0, 0.85, 1.02, 0.93, 0.78, 1.08, 0.97, 0.9];
  const employees = DEMO_PEOPLE.filter((u) => u.role === 'employee');
  const submissions: SubmissionRecord[] = [];
  const answers: AnswerRecord[] = [];
  employees.forEach((u, ei) => {
    for (const period of periods) {
      const isLast = period === periods[periods.length - 1];
      const state = !isLast ? 'SUBMITTED' : ei < 10 ? 'SUBMITTED' : ei < 12 ? 'DRAFT' : 'PENDING';
      if (state === 'PENDING') continue;
      const sk = skill[ei] + (rand() - 0.5) * 0.14;
      const pm = Math.round(200 * sk * (0.92 + rand() * 0.16));
      const am = Math.round(40 * sk * (0.8 + rand() * 0.4));
      const doctors = rand() < 0.85 ? 85 : 80 + Math.round(rand() * 10);
      const vals: Record<string, [number, number]> = {
        Q1: [pm + am, 0],
        Q2: [doctors, 0],
        Q3: [Math.min(doctors, Math.round(85 * sk * (0.9 + rand() * 0.15))), 0],
        Q4: [pm, 0],
        Q5: [am, 0],
        Q6: [Math.round(75 * sk * (0.9 + rand() * 0.2)), Math.round(120 * sk * (0.85 + rand() * 0.25))],
        Q7: [Math.round(200 * sk * (0.9 + rand() * 0.2)), 0],
      };
      const subId = `${u.user_id}|${period}`;
      const at = `${period}-28T09:00:00.000Z`;
      submissions.push({ submission_id: subId, user_id: u.user_id, team_id: u.team_id, period_id: period, status: state === 'SUBMITTED' ? 'SUBMITTED' : 'DRAFT', reopened: 'NO', overall_score: 0, submitted_at: state === 'SUBMITTED' ? at : '', updated_at: at, edited_by: '' });
      const useQs = state === 'DRAFT' ? DEFAULT_QUESTIONS.slice(0, 4) : DEFAULT_QUESTIONS;
      for (const q of useQs) {
        const [a, b] = vals[q.question_id];
        const sc = scoreQuestion(q, a, b);
        answers.push({ answer_id: `${subId}|${q.question_id}`, submission_id: subId, user_id: u.user_id, period_id: period, question_id: q.question_id, value: a, value_b: b, target_snapshot: q.target, target_b_snapshot: q.target_b, scoring_snapshot: q.scoring, weight_snapshot: q.weight, score: sc.pct, flag: sc.flag });
      }
    }
  });
  data.Submissions = submissions;
  data.Answers = answers;
  return data;
}
