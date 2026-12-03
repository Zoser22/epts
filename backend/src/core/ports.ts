import type { TableName, TableRows } from './types';

/** Key column of every table, used for upserts. AuditLog has none: it is append-only. */
export const KEYS: Record<TableName, string | null> = {
  Users: 'user_id',
  Teams: 'team_id',
  Questions: 'question_id',
  Periods: 'period_id',
  Submissions: 'submission_id',
  Answers: 'answer_id',
  Notes: 'note_id',
  AuditLog: null,
  Settings: 'key',
};

/** Data access. Implemented by Google Sheets in production and by memory in the mock API and tests. */
export interface Store {
  list<T extends TableName>(table: T): TableRows[T][];
  /** Insert or update by the table's key. Never creates two rows with the same key. */
  upsert<T extends TableName>(table: T, rows: TableRows[T][]): void;
  /** Add rows without a key check (AuditLog). */
  append<T extends TableName>(table: T, rows: TableRows[T][]): void;
}

export interface Cache {
  get(key: string): string | null;
  put(key: string, value: string, ttlSeconds: number): void;
  remove(key: string): void;
}

export interface Secrets {
  pepper: string;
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
