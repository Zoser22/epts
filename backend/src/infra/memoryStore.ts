import { KEYS, type Cache, type Store } from '../core/ports';
import { TABLES } from '../core/schema';
import type { TableName, TableRows } from '../core/types';

export type MemoryData = { [T in TableName]: TableRows[T][] };

export const emptyData = (): MemoryData => Object.fromEntries(TABLES.map((t) => [t, []])) as unknown as MemoryData;

/** In-memory Store used by unit tests, the local mock API and the browser demo. Returns copies, like reading a sheet would. */
export class MemoryStore implements Store {
  data: MemoryData;
  constructor(data: Partial<MemoryData> = {}) {
    this.data = { ...emptyData(), ...structuredClone(data) } as MemoryData;
  }
  list<T extends TableName>(table: T): TableRows[T][] {
    return structuredClone(this.data[table]) as TableRows[T][];
  }
  upsert<T extends TableName>(table: T, rows: TableRows[T][]): void {
    const key = KEYS[table] as keyof TableRows[T] | null;
    if (!key) return this.append(table, rows);
    const list = this.data[table] as TableRows[T][];
    for (const r of rows) {
      const i = list.findIndex((x) => x[key] === r[key]);
      if (i >= 0) list[i] = { ...r };
      else list.push({ ...r });
    }
  }
  append<T extends TableName>(table: T, rows: TableRows[T][]): void {
    (this.data[table] as TableRows[T][]).push(...structuredClone(rows));
  }
}

/** Cache with TTLs, driven by an injectable clock. */
export class MemoryCache implements Cache {
  private m = new Map<string, { v: string; exp: number }>();
  private clock: () => number;
  constructor(clock: () => number) {
    this.clock = clock;
  }
  get(k: string) {
    const e = this.m.get(k);
    if (!e) return null;
    if (e.exp <= this.clock()) {
      this.m.delete(k);
      return null;
    }
    return e.v;
  }
  put(k: string, v: string, ttl: number) {
    this.m.set(k, { v, exp: this.clock() + ttl * 1000 });
  }
  remove(k: string) {
    this.m.delete(k);
  }
  clear() {
    this.m.clear();
  }
}
