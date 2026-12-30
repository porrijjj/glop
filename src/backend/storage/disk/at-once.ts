/**
 * What still reads a disk while everything else in this program waits. Nothing new may use it: each part of Glopper that moves
 * to the storage no longer needs it, and once all of them have moved, this file goes.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Files } from '#backend/files/look.ts';
import { lookAtOnce } from './walk.ts';

export { isLookedInto, lookAtOnce } from './walk.ts';

export const textsIn = (root: string): Pick<Files, 'text'> => ({
  text: (place) => readFileSync(join(root, place), 'utf8'),
});

/** The files as they are now. */
export function onDisk(root: string): Files {
  const { files, shut } = lookAtOnce(root);
  return { places: files, shut, ...textsIn(root) };
}
