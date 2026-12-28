/** Says which records a few changed files matter to, when they matter to nothing else. */
import { type Differences, type Names } from '#backend/files/look-some.ts';
import type { Mark } from '#backend/files/look.ts';
import { idIn } from '#backend/files/ids.ts';
import * as places from '#backend/files/places.ts';
import { type Database, folded } from './database.ts';
import { note } from './notes.ts';
import { isSame } from './media.ts';
import { marksIn } from './texts.ts';

/** All that is in a folder comes between these two, since no other letter comes between them. */
export const inside = (folder: string) => [`${folder}/`, `${folder}0`] as const;
const IN = 'where place >= ? and place < ?';

function together(all: readonly ReadonlyMap<string, Mark>[]): Map<string, Mark> {
  const files = new Map<string, Mark>();
  for (const some of all) for (const [place, mark] of some) files.set(place, mark);
  return files;
}

/** The files that somebody saw at these places and in them before. */
export function* knownIn(db: Database, folders: Iterable<string>): Iterable<string> {
  for (const folder of folders)
    for (const [place] of db.all<[string]>(
      `select place from texts where place = ? union all select place from texts ${IN}`,
      folder,
      ...inside(folder),
    ))
      yield place;
}

/** The files that all records share, so everything in the folder of Glopper between and around its two folders of records. */
export function sharedIn(db: Database): Map<string, Mark> {
  const [from, end] = inside(places.HOME);
  const others = (['assets', 'tasks'] as const).flatMap((kind) => inside(places.recordsIn(kind)));
  const all = [from, ...others, end];
  return together([0, 2, 4].map((at) => marksIn(db, IN, all[at] ?? '', all[at + 1] ?? '')));
}

/** The markers that name one of these assets. */
const markersOf = (db: Database, ids: readonly string[]): Map<string, Mark> => {
  const [from, end] = inside(places.HOME);
  return together(
    ids.map((id) => marksIn(db, 'where (place < ? or place >= ?) and instr(text, ?) > 0', from, end, id)),
  );
};

/** The folders of all records that list a file at one of these places, or in it. */
const listingIn = (db: Database, names: Names): string[] =>
  Array.from(names.keys()).flatMap((name) =>
    db
      .all<[string]>(
        `select distinct sources.place from listed join sources using (record)
        where folded = ? or (folded >= ? and folded < ?)`,
        folded(name),
        ...inside(folded(name)),
      )
      .flat(),
  );

/** Those that aren't what they were, with what they are now. */
const changedIn = (db: Database, found: Differences): [string, Mark | undefined][] =>
  Array.from(found).filter(([place, mark]) => !isSame(marksIn(db, 'where place = ?', place).get(place), mark));

const kindOf = (folder: string) => (places.isIn(folder, places.recordsIn('tasks')) ? 'tasks' : 'assets');

const isDeleted = (db: Database, folder: string): boolean =>
  db.one("select 1 from items where id = ? and kind = 'deleted'", idIn(folder) ?? '') !== undefined;

/** Whether a record stays what it was for all others: the only one with its ID, and with the same files outside of here. */
function isAlone(db: Database, folder: string, files: ReadonlyMap<string, Mark>): boolean {
  const kind = kindOf(folder);
  const known = db.one('select place from sources where record = ?', idIn(folder) ?? '');
  if (known !== undefined && known !== folder) return false;
  const isThere = files.has(places.textOf(kind, folder));
  // A deleted one doesn't mind another one in its folder
  if (kind === 'assets') return isThere && known !== undefined && !isDeleted(db, folder);
  return isThere || !files.keys().some((place) => places.isIn(place, folder));
}

/** A few records with all that they are made from. */
export interface Some {
  readonly ids: readonly string[];
  /** The files there were. */
  readonly before: ReadonlyMap<string, Mark>;
  readonly files: ReadonlyMap<string, Mark>;
}

/** None when the changes can matter to any record, such as one of a shared file, or of what an asset has outside of here. */
export function someIn(db: Database, found: Differences, names: Names): Some | undefined {
  if (note(db, 'shut') !== '[]') return undefined;
  const changed = changedIn(db, found);
  const folders = new Set(listingIn(db, names));
  if (changed.length === 0 && folders.size === 0) return { ids: [], before: new Map(), files: new Map() };
  // What is wrong between records can be over with any change
  if (note(db, 'between') !== '[]') return undefined;
  for (const [place] of changed) {
    const folder = (['tasks', 'assets'] as const).some((kind) => places.isIn(place, places.recordsIn(kind)))
      ? places.recordOf(place)
      : undefined;
    if (folder === undefined) return undefined;
    folders.add(folder);
  }
  const ids = Array.from(folders, (folder) => idIn(folder) ?? '');
  if (ids.includes('')) return undefined;
  const assets = [...folders].filter((folder) => kindOf(folder) === 'assets').map((folder) => idIn(folder) ?? '');
  const own = Array.from(folders, (folder) => marksIn(db, IN, ...inside(folder)));
  const before = together([sharedIn(db), ...own, markersOf(db, assets)]);
  const files = new Map(before);
  for (const [place, mark] of changed)
    if (mark) files.set(place, mark);
    else files.delete(place);
  return [...folders].every((folder) => isAlone(db, folder, files)) ? { ids, before, files } : undefined;
}
