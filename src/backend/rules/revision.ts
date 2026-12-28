/** What a reviewer looked at, in one fingerprint that says whether it is still the same. */
import { createHash } from 'node:crypto';
import type { GivenFor } from './given.ts';
import { byCharacter } from './lists.ts';

/** It covers everything that a step is built on too, so nobody approves it for something else. */
export function revisionOf({ files, earlier = {} }: GivenFor): string {
  const before = Object.entries(earlier).toSorted(([a], [b]) => byCharacter(a, b));
  const lines = [files, ...before.map(([step, print]) => `${step} ${print}`)];
  return createHash('sha256').update(lines.join('\n')).digest('hex');
}
