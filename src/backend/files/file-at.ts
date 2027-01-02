/** Finds the files that somebody names for a change. */
import { isAbsolute, relative, resolve } from 'node:path';
import type { Change } from './change.ts';
import { refuseMissing } from './on-computer.ts';
import { path as listable } from './pieces.ts';
import { isGone } from './shut.ts';
import { NotSaved, refusedAt } from './write.ts';

type Its = Pick<Change, 'root' | 'known'>;

/**
 * Whether a project has a file. One behind a link that leads out of the project counts as not there. While nobody knows it
 * yet it counts as there, so that whatever comes next is asked for at the same time.
 */
export function hasFile({ known }: Its, place: string): boolean {
  const real = known.place(place);
  if (typeof real !== 'object') return true;
  if (isGone(real)) return false;
  throw refusedAt(place, real);
}

/** Refuses one that isn't there, and one that nobody can list. */
export function refuseUnlisted(its: Its, place: string): void {
  const why = listable.safeParse(place).error?.issues[0]?.message;
  if (why !== undefined) throw new NotSaved(`${place}: ${why}`);
  if (!hasFile(its, place)) throw new NotSaved(`File not found: ${place}`);
}

/** The place of a file from the folder of the project. None when it lies outside, which only its full path can say. */
export function placeInside(root: string, file: string): string | undefined {
  const inside = relative(root, resolve(root, file)).replaceAll('\\', '/');
  return isAbsolute(inside) || /^\.\.(?:\/|$)/u.test(inside) ? undefined : inside;
}

/** What a change calls one that is only copied, so it can also lie outside of the project. Refuses it like the others. */
export function anyFileAt(its: Its, file: string): string {
  const inside = placeInside(its.root, file);
  if (inside === undefined) refuseMissing(file);
  else refuseUnlisted(its, inside);
  return inside ?? file;
}
