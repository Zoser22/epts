import type { TableName } from './types';

/** Sheet columns, in order. `numeric` columns are read back as numbers; everything else is text. */
export const SCHEMA: Record<TableName, { cols: string[]; numeric: string[] }> = {
  Users: { cols: ['user_id', 'full_name', 'role', 'team_id', 'code_hash', 'active_status', 'locked', 'last_login'], numeric: [] },
  Teams: { cols: ['team_id', 'team_name', 'dm_user_id', 'active_status'], numeric: [] },
  Questions: {
    cols: ['question_id', 'text_en', 'hint', 'input_type', 'label_a', 'label_b', 'target', 'target_b', 'scoring', 'weight', 'sort_order', 'active_status'],
    numeric: ['target', 'target_b', 'weight', 'sort_order'],
  },
  Periods: { cols: ['period_id', 'status', 'closed_by', 'closed_at'], numeric: [] },
  Submissions: {
    cols: ['submission_id', 'user_id', 'team_id', 'period_id', 'status', 'reopened', 'overall_score', 'submitted_at', 'updated_at', 'edited_by'],
    numeric: ['overall_score'],
  },
  Answers: {
    cols: ['answer_id', 'submission_id', 'user_id', 'period_id', 'question_id', 'value', 'value_b', 'target_snapshot', 'target_b_snapshot', 'scoring_snapshot', 'weight_snapshot', 'score', 'flag'],
    numeric: ['value', 'value_b', 'target_snapshot', 'target_b_snapshot', 'weight_snapshot', 'score'],
  },
  Notes: { cols: ['note_id', 'about_user_id', 'period_id', 'author_id', 'author_role', 'type', 'text', 'created_at'], numeric: [] },
  AuditLog: { cols: ['timestamp', 'user_id', 'action', 'target', 'before', 'after'], numeric: [] },
  Settings: { cols: ['key', 'value'], numeric: [] },
};

export const TABLES = Object.keys(SCHEMA) as TableName[];
