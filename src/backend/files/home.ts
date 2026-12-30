/** Finds folders with the files of records, for a new one. */
import { posix } from 'node:path';
import type { Change } from './change.ts';
import { marker } from './formats.ts';
import { Gathering } from './look.ts';
import { path as listable } from './pieces.ts';
import { MARKER, markerIn, sayFolder } from './places.ts';
import { Problems, readFrom } from './problems.ts';
import { saysIn } from './says.ts';
import { isGone } from './shut.ts';
import { NotSaved, refusedIn } from './write.ts';

/** While nobody knows yet what is in a folder. */
const NOTHING = new Gathering().whole;

/**
 * The record that a marker names. None while nobody can read it, and while that isn't known yet. So whoever looks for one goes
 * through all of them the first time, and they are asked for together.
 */
function workIn(all: Change, place: string): string | undefined {
  const content = all.known.content(place);
  return content && new Problems().read(marker, { text: () => readFrom(place, content) }, place)?.work;
}

/** Whether another record has its files in a folder, or something nobody can read says so. */
function isOwned(all: Change, folder: string, isDeleted: (work: string) => boolean): boolean {
  const place = markerIn(folder);
  const content = all.known.content(place);
  if (!content || ('code' in content && isGone(content))) return false;
  const work = workIn(all, place);
  return work === undefined || !isDeleted(work);
}

/** Refuses a folder that is in the one of another record, or has one in it. Nobody could say whose the files in both are. */
function refuseNested(all: Change, folder: string, isDeleted: (work: string) => boolean): void {
  const names = folder.split('/');
  const above = names.map((_, at) => names.slice(0, at).join('/'));
  const { files, shut } = all.known.found(folder) ?? NOTHING;
  for (const [place, code] of shut) throw refusedIn(place, code);
  const under = [...files.keys()]
    .filter((place) => posix.basename(place) === MARKER && place !== markerIn(folder))
    .map((place) => posix.dirname(place))
    .toSorted(); // so that it always names the same one
  const other = [...above, ...under].find((one) => isOwned(all, one, isDeleted));
  if (other === undefined) return;
  throw new NotSaved(`${folder} cannot be used because it overlaps with another asset folder (${sayFolder(other)})`);
}

/** Its place the way all are written. It can be there already, but only with files that no other record has. */
export function homeFor(all: Change, called: string, isDeleted: (work: string) => boolean): string {
  const folder = posix.normalize(called).replace(/\/$/u, '');
  if (folder === '.') throw new NotSaved('Use a folder inside the project, not the project folder itself');
  const why = listable.safeParse(folder).error?.issues[0]?.message;
  if (why !== undefined) throw new NotSaved(`${folder}: ${why}`);
  const { other, isListed = true } = all.known.spot(folder) ?? {};
  if (other !== undefined) throw new NotSaved(`${other} is a file, not a folder. Choose a different path`);
  if (!isListed) throw new NotSaved(`${folder} is ignored by Glopper. Choose a different folder`);
  if (isOwned(all, folder, isDeleted))
    throw new NotSaved(`${folder} is already used by another asset. Choose a different folder`);
  refuseNested(all, folder, isDeleted);
  return folder;
}

/** What a record is called whose files are in this folder, until somebody gives it a name. */
export const nameFor = (folder: string): string => posix.basename(posix.normalize(folder));

/**
 * The same for files that Glopper copies from the folder of another record. It is a new one, so nothing in it can be in
 * the way.
 */
export function homeBeside(all: Change, called: string, other: string | undefined): string {
  const folder = homeFor(all, called, () => false);
  if (all.known.spot(folder)?.isThere === true) throw new NotSaved(`${folder} already exists. Choose a new folder`);
  if (other === undefined) throw new NotSaved('Cannot find the folder of the original asset');
  return folder;
}

/** The record whose files are in a folder. Refuses when no other folder says that too, since then it isn't a copy. */
export function whoseCopy(all: Change, called: string): { folder: string; work: string } {
  const folder = posix.normalize(called).replace(/\/$/u, '');
  const markers = [...(all.known.found('') ?? NOTHING).files.keys()].filter(
    (place) => posix.basename(place) === MARKER,
  );
  const own = markers.find((place) => place.toLowerCase() === `${folder}/${MARKER}`.toLowerCase());
  if (own === undefined) throw new NotSaved(`${folder} is not an asset folder`);
  const { work } = saysIn(marker, own, all.text(own));
  if (!markers.some((place) => place !== own && workIn(all, place) === work))
    throw new NotSaved(`No duplicate asset found for ${folder}; it does not appear to be a copy`);
  refuseNested(all, posix.dirname(own), () => false);
  return { folder: posix.dirname(own), work };
}
