/**
 * Demo mode only (VITE_DEMO=true): runs the real request handler in the browser against
 * in-memory sample data, so the app can be shown without Google Sheets. Data resets on reload.
 */
import { handleRequest } from '@core/api'
import { hashSecret } from '@core/auth'
import type { Platform, Secrets } from '@core/ports'
import { MemoryCache, MemoryStore } from '@backend/src/infra/memoryStore'
import { DEMO, buildSeed } from '@backend/mock/seed'
import { sha256Hex } from './sha256'

function browserPlatform(): Platform {
  let secrets: Secrets = { pepper: 'demo-pepper', adminUsername: DEMO.admin.username, adminPasswordHash: '' }
  const p: Platform = {
    now: () => new Date(),
    randomHex: (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join(''),
    sha256Hex,
    cache: new MemoryCache(() => Date.now()),
    secrets: () => secrets,
    withLock: (fn) => fn(),
    hashIterations: 20,
  }
  secrets = { ...secrets, adminPasswordHash: hashSecret(p, DEMO.admin.password) }
  return p
}

const platform = browserPlatform()
const store = new MemoryStore(buildSeed(platform))

export function demoRequest(body: string) {
  return handleRequest({ store, platform }, body)
}

export const DEMO_ACCOUNTS = {
  admin: DEMO.admin,
  employees: DEMO.employees.filter((e) => e.active).slice(0, 2),
}
