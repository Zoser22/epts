import { fail } from './errors';
import type { MonthRef } from './types';

export const LIMITS = {
  maxBodyBytes: 20_000,
  maxActual: 1_000_000,
  maxTarget: 1_000_000,
  minYear: 2020,
  maxYear: 2100,
  nameMax: 80,
  descriptionMax: 200,
  departmentMax: 60,
  passwordMax: 128,
  codeMax: 32,
} as const;

export const EMPLOYEE_ID_RE = /^[A-Z0-9][A-Z0-9_-]{1,19}$/;

export type Obj = Record<string, unknown>;

export function asObject(v: unknown, field = 'payload'): Obj {
  if (v === undefined || v === null) return {};
  if (typeof v !== 'object' || Array.isArray(v)) fail('VALIDATION', `${field} must be an object`);
  return v as Obj;
}

export function str(o: Obj, field: string, opts: { max: number; required?: boolean; trim?: boolean } = { max: 200 }): string {
  const raw = o[field];
  if (raw === undefined || raw === null || raw === '') {
    if (opts.required !== false) fail('VALIDATION', `${field} is required`, { [field]: 'Required' });
    return '';
  }
  if (typeof raw !== 'string') fail('VALIDATION', `${field} must be text`, { [field]: 'Must be text' });
  const s = opts.trim === false ? (raw as string) : (raw as string).trim();
  if (opts.required !== false && s.length === 0) fail('VALIDATION', `${field} is required`, { [field]: 'Required' });
  if (s.length > opts.max) fail('VALIDATION', `${field} is too long`, { [field]: `At most ${opts.max} characters` });
  return s;
}

export function int(o: Obj, field: string, min: number, max: number): number {
  const v = o[field];
  if (typeof v !== 'number' || !Number.isInteger(v)) fail('VALIDATION', `${field} must be a whole number`, { [field]: 'Whole number required' });
  const n = v as number;
  if (n < min || n > max) fail('VALIDATION', `${field} must be between ${min} and ${max}`, { [field]: `Between ${min} and ${max}` });
  return n;
}

export function num(o: Obj, field: string, min: number, max: number): number {
  const v = o[field];
  if (typeof v !== 'number' || !Number.isFinite(v)) fail('VALIDATION', `${field} must be a number`, { [field]: 'Number required' });
  const n = v as number;
  if (n < min || n > max) fail('VALIDATION', `${field} must be between ${min} and ${max}`, { [field]: `Between ${min} and ${max}` });
  return n;
}

export function oneOf<T extends string>(o: Obj, field: string, values: readonly T[]): T {
  const v = o[field];
  if (typeof v !== 'string' || !values.includes(v as T)) fail('VALIDATION', `${field} must be one of ${values.join(', ')}`, { [field]: 'Invalid value' });
  return v as T;
}

export function monthRef(o: Obj): MonthRef {
  return { month: int(o, 'month', 1, 12), year: int(o, 'year', LIMITS.minYear, LIMITS.maxYear) };
}

export function normalizeEmployeeId(raw: string): string {
  return raw.trim().toUpperCase();
}

export function employeeId(o: Obj, field = 'employeeId'): string {
  const id = normalizeEmployeeId(str(o, field, { max: 20 }));
  if (!EMPLOYEE_ID_RE.test(id)) fail('VALIDATION', 'Employee ID may use letters, digits, - and _ (2 to 20 characters)', { [field]: 'Invalid ID' });
  return id;
}

/**
 * Neutralise text that a spreadsheet would treat as a formula.
 * Used when writing user-supplied text to Sheets and to CSV exports.
 */
export function neutralizeFormula(s: string): string {
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}
