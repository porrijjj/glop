import { realpathSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { path as listable } from './pieces.ts';
import { NotSaved } from './write.ts';

export const isFile = (file: string) => statSync(file, { throwIfNoEntry: false })?.isFile() === true;

/** Whether what is at a place is in the project. A link can lead out of it, or to what nobody can list. */
export function isInside(root: string, place: string): boolean {
  const real = relative(realpathSync(root), realpathSync(join(root, place)));
  return listable.safeParse(real.replaceAll('\\', '/')).success;
}

/** Whether a project has a file. One behind a link that leads out of the project counts as not there. */
export const hasFile = (root: string, place: string): boolean => isFile(join(root, place)) && isInside(root, place);

/** Where a file is on this computer. Refuses one that isn't there, and one that nobody can list. */
export function fileAt(root: string, place: string): string {
  const why = listable.safeParse(place).error?.issues[0]?.message;
  if (why !== undefined) throw new NotSaved(`${place}: ${why}`);
  if (!hasFile(root, place)) throw new NotSaved(`There is no file ${place}`);
  return join(root, place);
}
