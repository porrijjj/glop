/** Finds a folder for the files of a new asset. */
import { lstatSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';
import { isLookedInto } from './look.ts';
import { path as listable } from './pieces.ts';
import { MARKER } from './places.ts';
import { NotSaved } from './write.ts';

/** A link counts as something else, since nothing is looked for behind one. */
const isTaken = (file: string) => lstatSync(file, { throwIfNoEntry: false })?.isDirectory() === false;

/** Its place the way all are written. It can be there already, but only with files that no other asset has. */
export function homeFor(root: string, called: string): string {
  const folder = posix.normalize(called).replace(/\/$/u, '');
  if (folder === '.') throw new NotSaved('Use a folder inside the project, not the one of the whole project');
  const why = listable.safeParse(folder).error?.issues[0]?.message;
  if (why !== undefined) throw new NotSaved(`${folder}: ${why}`);
  const names = folder.split('/');
  const above = names.map((_, at) => names.slice(0, at + 1).join('/'));
  const other = above.find((one) => isTaken(join(root, one)));
  if (other !== undefined) throw new NotSaved(`${other} is not a folder, so use another one`);
  if (!isLookedInto(root, folder)) throw new NotSaved(`glop never looks into ${folder}, so use another folder`);
  if (statSync(join(root, folder, MARKER), { throwIfNoEntry: false }))
    throw new NotSaved(`Another asset has its files in ${folder}, so use another folder`);
  return folder;
}
