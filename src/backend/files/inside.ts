/** Whether a place is in the project. A link can lead out of it, or to what nobody can list. */
import { lstatSync, realpathSync } from 'node:fs';
import { join, posix, relative } from 'node:path';
import { path as listable } from './pieces.ts';

const isListable = (place: string) => listable.safeParse(place).success;

/** Whether what is at a place is in the project. */
export const isInside = (root: string, place: string): boolean =>
  isListable(relative(realpathSync(root), realpathSync(join(root, place))).replaceAll('\\', '/'));

const isThere = (file: string) => lstatSync(file, { throwIfNoEntry: false }) !== undefined;

/** The same for a place where nothing has to be yet, so that whatever is written there stays in the project. */
export function staysInside(root: string, place: string): boolean {
  if (!isListable(place)) return false;
  let there = place;
  while (there !== '.' && !isThere(join(root, there))) there = posix.dirname(there);
  return there === '.' || isInside(root, there);
}
