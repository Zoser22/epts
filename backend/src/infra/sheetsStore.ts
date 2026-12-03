/// <reference types="google-apps-script" />
import { KEYS, type Store } from '../core/ports';
import { SCHEMA } from '../core/schema';
import type { TableName, TableRows } from '../core/types';
import { neutralizeFormula } from '../core/validation';

type Row = Record<string, unknown>;

interface Table {
  sheet: GoogleAppsScript.Spreadsheet.Sheet;
  header: string[];
  rows: Row[];
}

const cell = (v: unknown): unknown => (typeof v === 'string' ? neutralizeFormula(v) : v);
const asStr = (v: unknown): string => (v instanceof Date ? v.toISOString() : v === null || v === undefined ? '' : String(v));

/**
 * Google Sheets implementation of Store.
 * Columns are located by header name, so a Manager can reorder or add columns safely.
 * Each request reads a sheet at most once (memoised) and writes in batches.
 */
export class SheetsStore implements Store {
  private cache = new Map<TableName, Table>();
  constructor(private ss: GoogleAppsScript.Spreadsheet.Spreadsheet) {}

  /** Small tables that rarely change are also kept in CacheService so most requests skip the slow sheet read. Any write clears them. */
  private static readonly SHARED: TableName[] = ['Users', 'Teams', 'Questions', 'Settings', 'Periods', 'Submissions', 'Answers', 'Notes'];
  private shared = (name: TableName) => `tbl:${name}`;

  private table(name: TableName): Table {
    const hit = this.cache.get(name);
    if (hit) return hit;
    const sheet = this.ss.getSheetByName(name);
    if (!sheet) throw new Error(`Missing sheet "${name}". Run setupSpreadsheet() once.`);
    let values: unknown[][] | null = null;
    const useShared = SheetsStore.SHARED.includes(name);
    if (useShared) {
      try {
        const c = CacheService.getScriptCache().get(this.shared(name));
        if (c) values = JSON.parse(c);
      } catch {
        values = null;
      }
    }
    if (!values) {
      values = sheet.getDataRange().getValues();
      if (useShared) {
        try {
          const j = JSON.stringify(values);
          if (j.length < 95000) CacheService.getScriptCache().put(this.shared(name), j, 600);
        } catch {
          /* cache is optional */
        }
      }
    }
    const header = (values[0] || []).map((h) => String(h).trim());
    for (const col of SCHEMA[name].cols) if (!header.includes(col)) throw new Error(`Sheet "${name}" is missing column "${col}"`);
    const numeric = new Set(SCHEMA[name].numeric);
    const rows = values
      .slice(1)
      .filter((r) => r.some((c) => c !== '' && c !== null))
      .map((r) => {
        const o: Row = {};
        header.forEach((h, i) => {
          if (!h) return;
          const v = r[i];
          o[h] = numeric.has(h) ? (v === '' ? 0 : Number(v)) : asStr(v);
        });
        return o;
      });
    const t = { sheet, header, rows };
    this.cache.set(name, t);
    return t;
  }

  private toValues(t: Table, o: Row): unknown[] {
    return t.header.map((h) => (h in o ? cell(o[h]) : ''));
  }

  list<T extends TableName>(name: T): TableRows[T][] {
    const cols = SCHEMA[name].cols;
    const numeric = new Set(SCHEMA[name].numeric);
    return this.table(name).rows.map((r) => Object.fromEntries(cols.map((c) => [c, numeric.has(c) ? Number(r[c]) || 0 : String(r[c] ?? '')]))) as unknown as TableRows[T][];
  }

  private bust(name: TableName): void {
    if (SheetsStore.SHARED.includes(name)) CacheService.getScriptCache().remove(this.shared(name));
  }

  /** Update rows in place and append new ones, each in as few writes as possible. */
  upsert<T extends TableName>(name: T, items: TableRows[T][]): void {
    this.bust(name);
    try {
      this.upsertNow(name, items);
    } finally {
      this.bust(name); // again after the write, so a reader that cached the old rows meanwhile cannot keep them
    }
  }

  private upsertNow<T extends TableName>(name: T, items: TableRows[T][]): void {
    const key = KEYS[name];
    if (!key) return this.append(name, items);
    if (!items.length) return;
    const t = this.table(name);
    const index = new Map(t.rows.map((r, i) => [String(r[key]), i]));
    const appends: Row[] = [];
    const touched = new Set<number>();
    for (const raw of items) {
      const item = raw as unknown as Row;
      const i = index.get(String(item[key]));
      if (i === undefined) {
        index.set(String(item[key]), t.rows.length + appends.length);
        appends.push(item);
      } else {
        t.rows[i] = { ...t.rows[i], ...item };
        touched.add(i);
      }
    }
    if (touched.size > 3 && t.rows.length) {
      // Many rows changed: rewrite the block in one call instead of one call per row.
      t.sheet.getRange(2, 1, t.rows.length, t.header.length).setValues(t.rows.map((r) => this.toValues(t, r)));
    } else {
      for (const i of touched) t.sheet.getRange(i + 2, 1, 1, t.header.length).setValues([this.toValues(t, t.rows[i])]);
    }
    if (appends.length) this.append(name, appends as unknown as TableRows[T][]);
  }

  append<T extends TableName>(name: T, items: TableRows[T][]): void {
    if (!items.length) return;
    this.bust(name);
    const t = this.table(name);
    const rows = items as unknown as Row[];
    t.sheet.getRange(t.rows.length + 2, 1, rows.length, t.header.length).setValues(rows.map((r) => this.toValues(t, r)));
    t.rows.push(...rows.map((r) => ({ ...r })));
    this.bust(name);
  }
}
