import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { sha256Hex } from '../src/infra/sha256';

it('matches node crypto, including non-ASCII text', () => {
  for (const s of ['', 'abc', 'EMP-001:secret:pepper', 'مصطفى عمرو', 'a'.repeat(200), '😀x']) expect(sha256Hex(s)).toBe(createHash('sha256').update(s, 'utf8').digest('hex'));
});
