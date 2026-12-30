/** Finds folders with the files of records, for a new one. */
import { lstatSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';
import { saysIn } from './change.ts';
import { marker } from './formats.ts';
import { realPlace } from './inside.ts';
import { isLookedInto, lookAtOnce, textsIn } from '#backend/storage/disk/at-once.ts';
import { path as listable } from './pieces.ts';
import { MARKER, markerIn, sayFolder } from './places.ts';
import { Problems } from './problems.ts';
import { NotSaved, refusedIn } from './write.ts';

/** A link counts as something else, since nothing is looked for behind one. */
const isTaken = (file: string) => lstatSync(file, { throwIfNoEntry: false })?.isDirectory() === false;

/** The record that a marker names. */
const workIn = (root: string, place: string) => new Problems().read(marker, textsIn(root), place)?.work;

/** Whether another record has its files in a folder, or something nobody can read says so. */
function isOwned(root: string, folder: string, isDeleted: (work: string) => boolean): boolean {
  const place = markerIn(folder);
  if (!statSync(join(root, place), { throwIfNoEntry: false })) return false;
  const work = workIn(root, place);
  return work === undefined || !isDeleted(work);
}

/** Refuses a folder that is in the one of another record, or has one in it. Nobody could say whose the files in both are. */
function refuseNested(root: string, folder: string, isDeleted: (work: string) => boolean): void {
  const names = folder.split('/');
  const above = names.map((_, at) => names.slice(0, at).join('/'));
  const { files, shut } = lookAtOnce(join(root, folder));
  for (const [place, code] of shut) throw refusedIn(posix.join(folder, place), code);
  const under = [...files.keys()]
    .filter((place) => place.endsWith(`/${MARKER}`))
    .map((place) => posix.join(folder, posix.dirname(place)));
  const other = [...above, ...under].find((one) => isOwned(root, one, isDeleted));
  if (other === undefined) return;
  throw new NotSaved(`${folder} cannot be used because it overlaps with another asset folder (${sayFolder(other)})`);
}

/** Its place the way all are written. It can be there already, but only with files that no other record has. */
export function homeFor(root: string, called: string, isDeleted: (work: string) => boolean): string {
  const folder = posix.normalize(called).replace(/\/$/u, '');
  if (folder === '.') throw new NotSaved('Use a folder inside the project, not the project folder itself');
  const why = listable.safeParse(folder).error?.issues[0]?.message;
  if (why !== undefined) throw new NotSaved(`${folder}: ${why}`);
  const names = folder.split('/');
  const above = names.map((_, at) => names.slice(0, at + 1).join('/'));
  const other = above.find((one) => isTaken(join(root, one)));
  if (other !== undefined) throw new NotSaved(`${other} is a file, not a folder. Choose a different path`);
  if (!isLookedInto(root, realPlace(root, folder)))
    throw new NotSaved(`${folder} is ignored by Glopper. Choose a different folder`);
  if (isOwned(root, folder, isDeleted))
    throw new NotSaved(`${folder} is already used by another asset. Choose a different folder`);
  refuseNested(root, folder, isDeleted);
  return folder;
}

/** What a record is called whose files are in this folder, until somebody gives it a name. */
export const nameFor = (folder: string): string => posix.basename(posix.normalize(folder));

/**
 * The same for files that Glopper copies from the folder of another record. It is a new one, so nothing in it can be in
 * the way.
 */
export function homeBeside(root: string, called: string, other: string | undefined): string {
  const folder = homeFor(root, called, () => false);
  if (statSync(join(root, folder), { throwIfNoEntry: false }))
    throw new NotSaved(`${folder} already exists. Choose a new folder`);
  if (other === undefined) throw new NotSaved('Cannot find the folder of the original asset');
  return folder;
}

/** The record whose files are in a folder. Refuses when no other folder says that too, since then it isn't a copy. */
export function whoseCopy(root: string, called: string): { folder: string; work: string } {
  const folder = posix.normalize(called).replace(/\/$/u, '');
  const markers = [...lookAtOnce(root).files.keys()].filter((place) => posix.basename(place) === MARKER);
  const own = markers.find((place) => place.toLowerCase() === `${folder}/${MARKER}`.toLowerCase());
  if (own === undefined) throw new NotSaved(`${folder} is not an asset folder`);
  const { work } = saysIn(marker, own, textsIn(root).text(own));
  if (!markers.some((place) => place !== own && workIn(root, place) === work))
    throw new NotSaved(`No duplicate asset found for ${folder}; it does not appear to be a copy`);
  refuseNested(root, posix.dirname(own), () => false);
  return { folder: posix.dirname(own), work };
}
