/** The same for `keeps-for.ts`. */
import type { Keeps } from '#backend/files/keeps.ts';
import { keepsOn } from '#backend/storage/disk/keeps.ts';
import { keepsIn } from './keeps.ts';
import { keptAt } from './kept.ts';

export function keepsFor(home: string): Keeps {
  const [kept] = keptAt(home) ?? [];
  return kept ? keepsIn(kept) : keepsOn(home);
}
