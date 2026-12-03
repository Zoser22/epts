// Shared domain and API types. Imported by both the Apps Script backend and the web app.

export type Role = 'employee' | 'dm' | 'manager';
export type ActiveStatus = 'ACTIVE' | 'INACTIVE';
export type PeriodStatus = 'OPEN' | 'CLOSED';
export type ScoringType = 'ratio' | 'capped' | 'exact';
export type InputType = 'single' | 'ab';
export type PerformanceStatus = 'ACHIEVED' | 'ON_TRACK' | 'BELOW_TARGET' | 'NOT_SUBMITTED';
/** Submission state shown to people. PENDING means nothing saved yet. */
export type SubmissionState = 'PENDING' | 'IN_PROGRESS' | 'SUBMITTED';

// ---- Sheet rows ------------------------------------------------------------

export interface UserRecord {
  user_id: string;
  full_name: string;
  role: Role;
  team_id: string;
  code_hash: string;
  active_status: ActiveStatus;
  /** YES after too many wrong passwords; a Manager unlocks. */
  locked: 'YES' | 'NO';
  last_login: string;
}

export interface TeamRecord {
  team_id: string;
  team_name: string;
  dm_user_id: string;
  active_status: ActiveStatus;
}

export interface QuestionRecord {
  question_id: string;
  text_en: string;
  hint: string;
  input_type: InputType;
  label_a: string;
  label_b: string;
  target: number;
  /** Only for input_type "ab": the target of the second box. */
  target_b: number;
  scoring: ScoringType;
  weight: number;
  sort_order: number;
  active_status: ActiveStatus;
}

export interface PeriodRecord {
  period_id: string; // YYYY-MM
  status: PeriodStatus;
  closed_by: string;
  closed_at: string;
}

export interface SubmissionRecord {
  submission_id: string; // USER|YYYY-MM
  user_id: string;
  team_id: string;
  period_id: string;
  status: 'DRAFT' | 'SUBMITTED';
  /** YES when a Manager reopened it for the employee to change. */
  reopened: 'YES' | 'NO';
  overall_score: number;
  submitted_at: string;
  updated_at: string;
  edited_by: string;
}

export interface AnswerRecord {
  answer_id: string; // USER|YYYY-MM|Qn
  submission_id: string;
  user_id: string;
  period_id: string;
  question_id: string;
  value: number;
  value_b: number;
  target_snapshot: number;
  target_b_snapshot: number;
  scoring_snapshot: ScoringType;
  weight_snapshot: number;
  score: number;
  flag: 'DEFECT' | '';
}

export interface NoteRecord {
  note_id: string;
  about_user_id: string;
  period_id: string;
  author_id: string;
  author_role: Role;
  type: 'note' | 'reopen' | 'edit';
  text: string;
  created_at: string;
}

export interface AuditRecord {
  timestamp: string;
  user_id: string;
  action: string;
  target: string;
  before: string;
  after: string;
}

export interface SettingRecord {
  key: string;
  value: string;
}

export interface TableRows {
  Users: UserRecord;
  Teams: TeamRecord;
  Questions: QuestionRecord;
  Periods: PeriodRecord;
  Submissions: SubmissionRecord;
  Answers: AnswerRecord;
  Notes: NoteRecord;
  AuditLog: AuditRecord;
  Settings: SettingRecord;
}
export type TableName = keyof TableRows;

// ---- API views -------------------------------------------------------------

export interface AppSettings {
  overall_cap: number;
  achieved_at: number;
  on_track_at: number;
  show_rank_to_employee: boolean;
  first_period: string;
  utc_offset_hours: number;
}

export interface PublicUser {
  user_id: string;
  full_name: string;
  role: Role;
  team_id: string;
  team_name: string;
  active_status: ActiveStatus;
  locked: boolean;
}

export interface QuestionView {
  question_id: string;
  text_en: string;
  hint: string;
  input_type: InputType;
  label_a: string;
  label_b: string;
  target: number;
  target_b: number;
  scoring: ScoringType;
  weight: number;
}

export interface AnswerView {
  question_id: string;
  value: number | null;
  value_b: number | null;
  target: number;
  target_b: number;
  /** Real percentage for the question. */
  pct: number | null;
  pct_a: number | null;
  pct_b: number | null;
  /** The percentage used in the overall average (limited by overall_cap). */
  counted_pct: number | null;
  flag: 'DEFECT' | '';
}

export interface SubmissionView {
  user_id: string;
  full_name: string;
  team_id: string;
  team_name: string;
  period_id: string;
  state: SubmissionState;
  reopened: boolean;
  overall: number | null;
  status: PerformanceStatus;
  submitted_at: string | null;
  updated_at: string | null;
  edited_by: string | null;
  answers: AnswerView[];
  /** Questions whose real % is above the cap, so the dashboard can explain it. */
  capped: { question_id: string; text_en: string; pct: number; counted: number }[];
  warnings: string[];
}

export interface PeriodInfo {
  period_id: string;
  label: string;
  status: PeriodStatus;
  is_current: boolean;
}

export interface TrendPoint {
  period_id: string;
  overall: number | null;
}

export interface Rank {
  position: number;
  of: number;
}

export interface PersonData {
  view: SubmissionView;
  previous: SubmissionView | null;
  trend: TrendPoint[];
  periods: PeriodInfo[];
  questions: QuestionView[];
  /** Only for an employee looking at their own result, when the Manager allows it. */
  rank: Rank | null;
  notes: NoteView[];
}

export interface NoteView {
  note_id: string;
  author_name: string;
  author_role: Role;
  type: 'note' | 'reopen' | 'edit';
  text: string;
  created_at: string;
  period_id: string;
}

export interface QuestionnaireData {
  period: PeriodInfo;
  questions: QuestionView[];
  view: SubmissionView;
  editable: boolean;
  /** Why the form is read-only, if it is. */
  locked_reason: string | null;
}

export interface MemberRow {
  user_id: string;
  full_name: string;
  team_id: string;
  team_name: string;
  state: SubmissionState;
  overall: number | null;
  status: PerformanceStatus;
  updated_at: string | null;
}

export interface QuestionAverage {
  question_id: string;
  text_en: string;
  target: number;
  average_pct: number | null;
  by_team?: { team_id: string; team_name: string; average_pct: number | null }[];
}

export interface TeamData {
  team: { team_id: string; team_name: string; dm_name: string };
  period: PeriodInfo;
  counts: { total: number; submitted: number; in_progress: number; pending: number };
  average: number | null;
  rows: MemberRow[];
  question_averages: QuestionAverage[];
  trend: TrendPoint[];
}

export interface TeamSummary {
  team_id: string;
  team_name: string;
  dm_name: string;
  members: number;
  submitted: number;
  average: number | null;
}

export interface OverviewData {
  period: PeriodInfo;
  counts: { total: number; submitted: number; in_progress: number; pending: number };
  average: number | null;
  teams: TeamSummary[];
  team_ranking: TeamSummary[];
  employee_ranking: MemberRow[];
  question_averages: QuestionAverage[];
  team_trends: { team_id: string; team_name: string; points: TrendPoint[] }[];
  accounts: { users: number; locked: number; inactive: number };
  recent_audit: AuditRecord[];
}

export interface PersonRow extends PublicUser {
  state: SubmissionState;
  overall: number | null;
}

export interface ExportRow {
  user_id: string;
  full_name: string;
  team_name: string;
  period_id: string;
  question: string;
  value: number | null;
  value_b: number | null;
  target: number;
  pct: number | null;
  overall: number | null;
  state: SubmissionState;
}

export interface SessionInfo {
  user_id: string;
  name: string;
  role: Role;
  team_id: string;
  team_name: string;
  permissions: string[];
  current_period: PeriodInfo;
  settings: AppSettings;
}

export interface LoginResult extends SessionInfo {
  token: string;
}

export interface SaveUserResult {
  user: PublicUser;
  /** Only present when a new password was generated. Shown to the Manager once. */
  password?: string;
}

export type ErrorCode =
  | 'BAD_REQUEST'
  | 'UNAUTHENTICATED'
  | 'INVALID_CREDENTIALS'
  | 'FORBIDDEN'
  | 'VALIDATION'
  | 'NOT_FOUND'
  | 'PERIOD_CLOSED'
  | 'LOCKED'
  | 'RATE_LIMITED'
  | 'CONFLICT'
  | 'INTERNAL';

export type ApiResponse<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ErrorCode; message: string; fields?: Record<string, string> } };

export type AnswerInput = Record<string, { a: number; b?: number }>;

/** Request and response shapes for every action. Keeps the client and server in step. */
export interface ApiActions {
  login: { req: { identifier: string; password: string }; res: LoginResult };
  logout: { req: Record<string, never>; res: { done: true } };
  getSession: { req: Record<string, never>; res: SessionInfo };
  listPeriods: { req: Record<string, never>; res: PeriodInfo[] };

  getPerson: { req: { userId?: string; periodId?: string }; res: PersonData };
  getQuestionnaire: { req: { periodId?: string }; res: QuestionnaireData };
  saveAnswers: { req: { periodId?: string; answers: AnswerInput; submit: boolean }; res: QuestionnaireData };

  getTeam: { req: { teamId?: string; periodId?: string }; res: TeamData };
  compare: { req: { userIds: string[]; periodId?: string }; res: SubmissionView[] };
  exportReport: { req: { periodId?: string; teamId?: string }; res: ExportRow[] };
  addNote: { req: { userId: string; periodId: string; text: string }; res: NoteView };

  getOverview: { req: { periodId?: string }; res: OverviewData };
  listTeams: { req: Record<string, never>; res: TeamSummary[] };
  saveTeam: { req: { team: Partial<TeamRecord> & { team_name: string; dm_user_id: string }; isNew: boolean }; res: TeamRecord };
  listPeople: { req: { periodId?: string }; res: PersonRow[] };
  saveUser: { req: { user: { user_id?: string; full_name: string; role: Role; team_id: string; active_status: ActiveStatus }; isNew: boolean }; res: SaveUserResult };
  resetPassword: { req: { userId: string }; res: { password: string } };
  unlockUser: { req: { userId: string }; res: { done: true } };
  listQuestions: { req: Record<string, never>; res: QuestionRecord[] };
  saveQuestion: { req: { question: Partial<QuestionRecord> & { text_en: string }; isNew: boolean }; res: QuestionRecord };
  setPeriodStatus: { req: { periodId: string; status: PeriodStatus }; res: PeriodInfo };
  reopenSubmission: { req: { userId: string; periodId: string; note?: string }; res: SubmissionView };
  editSubmission: { req: { userId: string; periodId: string; answers: AnswerInput; note?: string }; res: SubmissionView };
  listAudit: { req: { limit?: number }; res: AuditRecord[] };
  getSettings: { req: Record<string, never>; res: AppSettings };
  saveSettings: { req: { settings: Partial<AppSettings> }; res: AppSettings };
}

export type ActionName = keyof ApiActions;
