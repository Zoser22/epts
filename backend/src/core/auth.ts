import { fail } from './errors';
import type { Ctx, Platform } from './ports';
import type { Role, UserRecord } from './types';

export const SESSION_TTL_SECONDS = 6 * 60 * 60; // CacheService maximum
export const RATE = {
  loginFailuresPerId: 5,
  loginWindowSeconds: 15 * 60,
  lockSeconds: 60 * 60,
  /** Wrong passwords inside the 6 hours CacheService can remember before the account is locked until a Manager unlocks it. */
  hardLockFailures: 10,
  globalFailuresPerMinute: 60,
  requestsPerSessionPerMinute: 120,
} as const;

/** Normalises what a person types: case, spaces and the dash don't matter. */
export const normalizeCode = (code: string): string => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** The part of a user ID before the dash: EMP, DM or MGR. */
export const idPrefix = (userId: string): string => userId.split('-')[0];

/** A password looks like its owner's ID with 3 digits of their own: EMP-261. */
export const passwordFor = (userId: string, digits: string): string => `${idPrefix(userId)}-${digits}`;

const trivial = (d: string) => /^(\d)\1\1$/.test(d) || '0123456789'.includes(d) || '9876543210'.includes(d) || d.endsWith('00');

/** Picks 3 digits that no other user already uses (checked against every stored hash). */
export function freeDigits(ctx: Ctx, users: UserRecord[], taken: Set<string> = new Set()): string {
  for (let i = 0; i < 500; i++) {
    const n = parseInt(ctx.platform.randomHex(4), 16) % 900;
    const d = String(100 + n);
    if (trivial(d) || taken.has(d)) continue;
    if (users.some((u) => verifySecret(ctx.platform, normalizeCode(passwordFor(u.user_id, d)), u.code_hash))) continue;
    return d;
  }
  throw new Error('No free 3-digit password left');
}

function derive(p: Platform, secret: string, salt: string, pepper: string, iterations: number): string {
  let h = p.sha256Hex(`${salt}:${secret}:${pepper}`);
  for (let i = 1; i < iterations; i++) h = p.sha256Hex(h + salt);
  return h;
}

/** Stored format: v1$<iterations>$<salt>$<hash>. */
export function hashSecret(p: Platform, secret: string): string {
  const salt = p.randomHex(16);
  const it = p.hashIterations;
  return `v1$${it}$${salt}$${derive(p, secret, salt, p.secrets().pepper, it)}`;
}

export function verifySecret(p: Platform, secret: string, stored: string): boolean {
  const parts = (stored || '').split('$');
  if (parts.length !== 4 || parts[0] !== 'v1') return false;
  const it = Number(parts[1]);
  if (!Number.isInteger(it) || it < 1 || it > 1_000_000) return false;
  return constantTimeEqual(derive(p, secret, parts[2], p.secrets().pepper, it), parts[3]);
}

export function constantTimeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

export interface Session {
  role: Role;
  user_id: string;
  name: string;
  /** sha256 of the token; used as the cache key and the rate-limit key. */
  key: string;
}

const sessionKey = (p: Platform, token: string) => `sess:${p.sha256Hex(token)}`;

export function createSession(ctx: Ctx, data: Omit<Session, 'key'>): string {
  const token = ctx.platform.randomHex(32);
  ctx.platform.cache.put(sessionKey(ctx.platform, token), JSON.stringify(data), SESSION_TTL_SECONDS);
  return token;
}

export function readSession(ctx: Ctx, token: unknown): Session {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) fail('UNAUTHENTICATED', 'Please sign in');
  const key = sessionKey(ctx.platform, token as string);
  const raw = ctx.platform.cache.get(key);
  if (!raw) fail('UNAUTHENTICATED', 'Your session has expired. Please sign in again');
  // Sliding expiry: every request renews the 6 hours.
  ctx.platform.cache.put(key, raw as string, SESSION_TTL_SECONDS);
  return { ...(JSON.parse(raw as string) as Omit<Session, 'key'>), key };
}

export function endSession(ctx: Ctx, token: unknown): void {
  if (typeof token === 'string') ctx.platform.cache.remove(sessionKey(ctx.platform, token));
}

// ---- Rate limiting -------------------------------------------------------

function bump(p: Platform, key: string, ttl: number): number {
  const n = Number(p.cache.get(key) || '0') + 1;
  p.cache.put(key, String(n), ttl);
  return n;
}

function minuteBucket(p: Platform): number {
  return Math.floor(p.now().getTime() / 60_000);
}

/** Throws RATE_LIMITED if this login identity is locked or the global failure cap is hit. */
export function assertLoginAllowed(p: Platform, identity: string): void {
  if (p.cache.get(`lock:${identity}`)) fail('RATE_LIMITED', 'Too many failed attempts. Try again in 15 minutes');
  const global = Number(p.cache.get(`fail:global:${minuteBucket(p)}`) || '0');
  if (global >= RATE.globalFailuresPerMinute) fail('RATE_LIMITED', 'Too many sign-in attempts. Try again in a minute');
}

export function recordLoginFailure(p: Platform, identity: string): void {
  bump(p, `fail:global:${minuteBucket(p)}`, 60);
  const n = bump(p, `fail:${identity}`, RATE.loginWindowSeconds);
  if (n >= RATE.loginFailuresPerId) {
    p.cache.put(`lock:${identity}`, '1', RATE.lockSeconds);
    p.cache.remove(`fail:${identity}`);
  }
}

export function clearLoginFailures(p: Platform, identity: string): void {
  p.cache.remove(`fail:${identity}`);
}

export function assertSessionRate(p: Platform, s: Session): void {
  const n = bump(p, `rl:${s.key}:${minuteBucket(p)}`, 60);
  if (n > RATE.requestsPerSessionPerMinute) fail('RATE_LIMITED', 'Too many requests. Please slow down');
}
