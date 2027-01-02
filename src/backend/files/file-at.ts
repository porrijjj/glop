/** Finds the files that somebody names for a change. */
import { isAbsolute, relative, resolve } from 'node:path';
import { outsideFile } from '#backend/rules/files.ts';
import type { Change } from './change.ts';
import { refuseMissing } from './on-computer.ts';
import { whyUnlisted } from './pieces.ts';
import { isAway, isGone } from './shut.ts';
import { NotSaved, refusedAt } from './write.ts';

type Its = Pick<Change, 'root' | 'known' | 'outside'>;

/**
 * Whether a project has a file. One behind a link that leads out of the project counts as not there. While nobody knows it
 * yet it counts as there, so that whatever comes next is asked for at the same time.
 */
export function hasFile({ known }: Pick<Its, 'known'>, place: string): boolean {
  const real = known.place(place);
  if (typeof real !== 'object') return true;
  if (isGone(real)) return false;
  throw refusedAt(place, real);
}

/** The same, also when it is in a folder outside that this computer doesn't have. */
export function isHere(its: Pick<Its, 'known'>, place: string): boolean {
  const real = its.known.place(place);
  return typeof real === 'object' && isAway(real) ? false : hasFile(its, place);
}

/** Refuses one that isn't there, and one that nobody can list. */
export function refuseUnlisted(its: Pick<Its, 'known'>, place: string): void {
  const why = whyUnlisted(place);
  if (why !== undefined) throw new NotSaved(`${place}: ${why}`);
  if (!hasFile(its, place)) throw new NotSaved(`File not found: ${place}`);
}

/** The place of a file from the folder of the project. None when it lies outside, which only its full path can say. */
export function placeInside(root: string, file: string): string | undefined {
  const inside = relative(root, resolve(root, file)).replaceAll('\\', '/');
  return isAbsolute(inside) || /^\.\.(?:\/|$)/u.test(inside) ? undefined : inside;
}

/** The full path of a file or a folder outside that somebody named as the project does, for what only copies it. Any other stays as it is. */
export const inFull = ({ outside }: Pick<Its, 'outside'>, called: string): string => outside.full(called) ?? called;

/** The place of a file that stays where it is, also outside of the project. */
export const placeOf = ({ root, outside }: Pick<Its, 'root' | 'outside'>, called: string): string =>
  outsideFile(called) ? called : (placeInside(root, called) ?? outside.nameOf(called));

/** What a change calls one that is only copied, so it can also lie outside of the project. Refuses it like the others. */
export function anyFileAt(its: Its, called: string): string {
  const file = inFull(its, called);
  const inside = placeInside(its.root, file);
  if (inside === undefined) refuseMissing(file);
  else refuseUnlisted(its, inside);
  return inside ?? file;
}
