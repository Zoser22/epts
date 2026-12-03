/**
 * Demo mode only (VITE_DEMO=true): runs the real request handler in the browser against
 * in-memory sample data (fictional people), so the app can be shown without Google Sheets.
 * Data resets on reload.
 */
import { handleRequest } from '@core/api'
import type { Platform } from '@core/ports'
import { MemoryCache, MemoryStore } from '@backend/src/infra/memoryStore'
import { DEMO_NOW, DEMO_PEOPLE, buildSeed, demoPassword } from '@backend/mock/seed'
import { sha256Hex } from './sha256'

const offset = DEMO_NOW.getTime() - Date.now()
const clock = () => Date.now() + offset
const platform: Platform = {
  now: () => new Date(clock()),
  randomHex: (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join(''),
  sha256Hex,
  cache: new MemoryCache(clock),
  secrets: () => ({ pepper: 'demo-pepper' }),
  withLock: (fn) => fn(),
  hashIterations: 20,
}
const store = new MemoryStore(buildSeed(platform, { firstPeriod: '2026-06' }))

export function demoRequest(body: string) {
  return handleRequest({ store, platform }, body)
}

const pick = (id: string, note: string) => {
  const p = DEMO_PEOPLE.find((x) => x.user_id === id)!
  return { id, name: p.full_name, password: demoPassword(id), note }
}
export const DEMO_ACCOUNTS = [
  pick('EMP-013', 'Employee · not submitted yet'),
  pick('EMP-001', 'Employee · already submitted'),
  pick('DM-01', 'District Manager'),
  pick('MGR-01', 'Manager'),
]
