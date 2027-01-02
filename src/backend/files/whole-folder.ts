/** A folder that somebody names in place of a file, such as a finished web game. It stands for all that is in it. */
import { basename, join, posix, resolve } from 'node:path';
import type { Change } from './change.ts';
import { hasFile, placeInside, refuseUnlisted } from './file-at.ts';
import { refuseKept } from './on-computer.ts';
import { isListable } from './inside.ts';
import { titleOf } from './page-title.ts';
import { HOME, MARKER } from './places.ts';
import { isAddress } from '#backend/rules/files.ts';
import { isGone } from './shut.ts';
import { NotSaved, refusedIn } from './write.ts';

/** What a browser opens when somebody only names a folder. */
const OPENS = 'index.html';
/** What only Git and Glopper read. Some of it would keep Git from saving the rest. */
const NOT_ITS_OWN = /(?:^|\/)\.(?:git|glopper)/iu;

export interface WholeFolder {
  /** The title of what opens, as for a website. Without one it is that of the folder. */
  readonly name: string;
  /** From the folder of the project, or a full path when it lies outside. */
  readonly place: string;
  /** What opens, by its path from there like the others. */
  readonly opens: string;
  readonly others: readonly string[];
}

type Its = Pick<Change, 'root' | 'known'>;

/** Every file in a folder. None when it isn't one, and while nobody knows that yet. */
function filesIn(its: Its, called: string, place: string): readonly string[] | undefined {
  const below = its.known.below(place);
  if (below === undefined || !('code' in below)) return below;
  if (isGone(below)) return undefined;
  throw refusedIn(called, below.code);
}

/** None for anything but a folder, and while nobody knows yet what it is. */
function wholeFolder(its: Its, called: string): WholeFolder | undefined {
  // Also in a folder that the whole project is in
  if (placeInside(resolve(its.root, called), join(its.root, HOME)) !== undefined)
    throw new NotSaved(`${called} contains a glopper folder. Choose another folder`);
  const inside = placeInside(its.root, called);
  if (inside !== undefined && hasFile(its, inside)) return undefined;
  const place = inside ?? called;
  const below = filesIn(its, called, place);
  if (!below) return undefined;
  if (inside === undefined) refuseKept(called);
  const files = below.filter((file) => !NOT_ITS_OWN.test(file) && posix.basename(file) !== MARKER);
  const opens = files.find((file) => file.toLowerCase() === OPENS);
  if (opens === undefined)
    throw new NotSaved(`${called} has no ${OPENS}. Name the folder that contains it, or name each file`);
  const wrong = files.find((file) => !isListable(file));
  if (wrong !== undefined) refuseUnlisted(its, posix.join(place, wrong));
  return {
    name: titleOf(its, posix.join(place, opens)) ?? basename(place),
    place,
    opens,
    others: files.filter((file) => file !== opens),
  };
}

/** The same for what somebody names. It can also be a folder in that of a record, which is `own`, by its path from there. */
export const folderFrom = (its: Its, called: string, own = ''): WholeFolder | undefined =>
  isAddress(called)
    ? undefined
    : ((own === '' ? undefined : wholeFolder(its, posix.join(own, called))) ?? wholeFolder(its, called));

/** Those among what somebody names, each with the places of its files. */
export function foldersAmong(
  its: Its,
  all: readonly string[] = [],
  own?: string,
): ReadonlyMap<string, Pick<WholeFolder, 'name' | 'opens' | 'others'>> {
  const folders = all.flatMap((called) => {
    const whole = folderFrom(its, called, own);
    if (!whole) return [];
    const at = (file: string) => posix.join(whole.place, file);
    return [[called, { name: whole.name, opens: at(whole.opens), others: whole.others.map(at) }] as const];
  });
  return new Map(folders);
}
