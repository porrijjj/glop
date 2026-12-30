/**
 * What still reads a disk while everything else in this program waits. Nothing new may use it: each part of Glopper that moves
 * to the storage no longer needs it, and once all of them have moved, this file goes.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Files, Look } from '#backend/files/look.ts';
import { knownAt, type Names, withThese } from '#backend/files/names.ts';
import { lookSome } from './some.ts';
import { lookAtOnce } from './walk.ts';

export { lookSome } from './some.ts';
export { isLookedInto, lookAtOnce } from './walk.ts';

export const textsIn = (root: string): Pick<Files, 'text'> => ({
  text: (place) => readFileSync(join(root, place), 'utf8'),
});

/** The files as they are now. */
export function onDisk(root: string): Files {
  const { files, shut } = lookAtOnce(root);
  return { places: files, shut, ...textsIn(root) };
}

/** What somebody saw, with every file at these places as it is now. None when somebody has to look at all of it again. */
export function withNewer(root: string, { files, shut }: Look, names: Names): Look | undefined {
  if (names.size === 0) return { files, shut };
  const these = lookSome(root, names, (folders) => knownAt(files.keys(), folders));
  return these && withThese({ files, shut }, these);
}
