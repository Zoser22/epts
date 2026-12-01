/// <reference types="google-apps-script" />
import type { Platform, Secrets } from '../core/ports';

/** Hash iterations for new hashes. Apps Script is slow at hashing; 2,000 keeps a login near 1 second. */
export const GAS_HASH_ITERATIONS = 2000;

const toHex = (bytes: number[]): string => bytes.map((b) => ((b + 256) % 256).toString(16).padStart(2, '0')).join('');

export function gasPlatform(): Platform {
  const props = PropertiesService.getScriptProperties();
  return {
    now: () => new Date(),
    randomHex: (n) => {
      // Utilities.getUuid() is backed by a cryptographically secure generator.
      let hex = '';
      // Drop the fixed version (index 12) and variant (index 16) characters, keeping 30 random hex chars.
      while (hex.length < n * 2) {
        const u = Utilities.getUuid().replace(/-/g, '');
        hex += u.slice(0, 12) + u.slice(13, 16) + u.slice(17);
      }
      return hex.slice(0, n * 2);
    },
    sha256Hex: (s) => toHex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)),
    cache: {
      get: (k) => CacheService.getScriptCache().get(k),
      put: (k, v, ttl) => CacheService.getScriptCache().put(k, v, Math.min(ttl, 21600)),
      remove: (k) => CacheService.getScriptCache().remove(k),
    },
    secrets: (): Secrets => {
      const pepper = props.getProperty('PEPPER');
      if (!pepper) throw new Error('PEPPER is not set. Run setupSpreadsheet() once.');
      return {
        pepper,
        adminUsername: props.getProperty('ADMIN_USERNAME') || '',
        adminPasswordHash: props.getProperty('ADMIN_PASSWORD_HASH') || '',
      };
    },
    withLock: <T,>(fn: () => T): T => {
      const lock = LockService.getScriptLock();
      lock.waitLock(20000);
      try {
        return fn();
      } finally {
        lock.releaseLock();
      }
    },
    hashIterations: GAS_HASH_ITERATIONS,
  };
}
