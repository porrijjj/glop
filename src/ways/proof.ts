/** How two who know a secret show it to each other without saying it, since another program can listen in place of either. */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/** Something nobody has said before, and nobody can guess. */
export const fresh = (): string => randomBytes(32).toString('base64url');

export function isSame(one: string, other: string): boolean {
  const [first, second] = [Buffer.from(one), Buffer.from(other)];
  // Two texts of one length can have a different number of bytes, and comparing those would throw
  return first.length === second.length && timingSafeEqual(first, second);
}

/** Only who knows the secret can make it, and it is good for nothing but what was said. */
export const proofOf = (secret: string, ...said: readonly string[]): string =>
  createHmac('sha256', secret).update(JSON.stringify(said)).digest('base64url');
