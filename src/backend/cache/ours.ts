/** Whether this glopper made a cache here. One that came with a project from somebody else could say anything. */
import { createHash } from 'node:crypto';
import { statSync } from 'node:fs';
import { isDamaged } from '#backend/files/sqlite.ts';

/** Says that a cache was made by another version of glopper, or somewhere else. */
export class NotOurs extends Error {
  override name = 'NotOurs';
}

/** Whether a cache has to be made again before anybody can open it. */
export const isOfNoUse = (error: unknown): boolean => isDamaged(error) || error instanceof NotOurs;

/** A number for a file where it is on this disk. A copy has another one, so a cache that keeps its own can't be from elsewhere. */
export function markOf(place: string): number {
  const { dev, ino } = statSync(place, { bigint: true });
  return createHash('sha256').update(`${dev}:${ino}`).digest().readInt32BE();
}
