import { createHash, randomBytes } from 'node:crypto';
import type { Platform, Secrets } from '../src/core/ports';
import { MemoryCache } from '../src/infra/memoryStore';

export interface NodePlatform extends Platform {
  cache: MemoryCache;
  /** Moves the mock clock forward (tests use it to expire locks and sessions). */
  advance(ms: number): void;
  setSecrets(s: Secrets): void;
}

export function createNodePlatform(opts: { hashIterations?: number; start?: Date } = {}): NodePlatform {
  let offset = 0;
  const base = opts.start ? opts.start.getTime() - Date.now() : 0;
  const clock = () => Date.now() + base + offset;
  let secrets: Secrets = { pepper: 'test-pepper', adminUsername: 'admin', adminPasswordHash: '' };
  return {
    now: () => new Date(clock()),
    randomHex: (n) => randomBytes(n).toString('hex'),
    sha256Hex: (s) => createHash('sha256').update(s, 'utf8').digest('hex'),
    cache: new MemoryCache(clock),
    secrets: () => secrets,
    setSecrets: (s) => {
      secrets = s;
    },
    withLock: (fn) => fn(),
    hashIterations: opts.hashIterations ?? 1000,
    advance: (ms) => {
      offset += ms;
    },
  };
}
