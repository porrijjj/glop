import { realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { path as listable, reachable } from './pieces.ts';
import { NotSaved } from './write.ts';

const isFile = (file: string) => statSync(file, { throwIfNoEntry: false })?.isFile() === true;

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

/** The place of a file from the folder of the project. None when it lies outside, which only its full path can say. */
export function placeInside(root: string, file: string): string | undefined {
  const inside = relative(root, resolve(root, file)).replaceAll('\\', '/');
  return isAbsolute(inside) || inside.startsWith('../') ? undefined : inside;
}

/** The same for one that is only copied, so it can also lie outside of the project. */
export function anyFileAt(root: string, file: string): string {
  const inside = placeInside(root, file);
  if (inside !== undefined) return fileAt(root, inside);
  if (!isFile(file)) throw new NotSaved(`There is no file ${file}`);
  const why = reachable.safeParse(file.replaceAll('\\', '/')).error?.issues[0]?.message;
  if (why !== undefined) throw new NotSaved(`${file}: ${why}`);
  return file;
}
