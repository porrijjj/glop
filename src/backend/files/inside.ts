/** Whether a place is in the project. A link can lead out of it, or to what nobody can list. */
import { lstatSync } from 'node:fs';
import { join, posix } from 'node:path';
import { path as listable } from './pieces.ts';
import { realPathFrom } from './real-path.ts';

export const isListable = (place: string) => listable.safeParse(place).success;
const isThere = (file: string) => lstatSync(file, { throwIfNoEntry: false }) !== undefined;

/** Where something in a project really is. What isn't there yet keeps its name. */
export function realPlace(root: string, place: string): string {
  let there = place;
  while (there !== '.' && !isThere(join(root, there))) there = posix.dirname(there);
  const real = realPathFrom(root, join(root, there)).replaceAll('\\', '/');
  return posix.join(real, there === '.' ? place : place.slice(there.length));
}

/** Whether what is at a place is in the project. */
export const isInside = (root: string, place: string): boolean => isListable(realPlace(root, place));

/** The same for a place where nothing has to be yet, so that whatever is written there stays in the project. */
export const staysInside = (root: string, place: string): boolean => isListable(place) && isInside(root, place);
