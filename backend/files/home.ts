/** Finds folders with the files of assets, for a new one. */
import { lstatSync, readFileSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';
import * as formats from './formats.ts';
import { isLookedInto, look } from './look.ts';
import { path as listable } from './pieces.ts';
import { MARKER } from './places.ts';
import { Problems } from './problems.ts';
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

/** What an asset is called whose files are in this folder, until somebody gives it a name. */
export const nameFor = (folder: string): string => posix.basename(posix.normalize(folder));

/** The same for files that glop copies from the folder of another asset. It is a new one, so nothing in it can be in the way. */
export function homeBeside(root: string, called: string, other: string | undefined): string {
  const folder = homeFor(root, called);
  if (statSync(join(root, folder), { throwIfNoEntry: false }))
    throw new NotSaved(`${folder} is there already, so use a new folder`);
  // Windows finds a folder however its name is written
  if (other === undefined) throw new NotSaved('Nobody knows where the files of the original are');
  if (other === '' || `${folder}/`.toLowerCase().startsWith(`${other}/`.toLowerCase()))
    throw new NotSaved(`${folder} is in the folder of the original, so use one outside of it`);
  return folder;
}

/** The asset whose files are in a folder. Refuses when no other folder says that too, since then it isn't a copy. */
export function whoseCopy(root: string, called: string): { folder: string; asset: string } {
  const folder = posix.normalize(called).replace(/\/$/u, '');
  const markers = [...look(root).keys()].filter((place) => posix.basename(place) === MARKER);
  const text = (place: string) => readFileSync(join(root, place), 'utf8');
  const assetIn = (place: string) => new Problems().read(formats.marker, { text }, place)?.asset;
  const own = markers.find((place) => place.toLowerCase() === `${folder}/${MARKER}`.toLowerCase());
  const asset = own === undefined ? undefined : assetIn(own);
  if (own === undefined || asset === undefined) throw new NotSaved(`${folder} is not the folder of an asset`);
  if (!markers.some((place) => place !== own && assetIn(place) === asset))
    throw new NotSaved(`No other folder has the same asset as ${folder}, so nobody copied it`);
  return { folder: posix.dirname(own), asset };
}
