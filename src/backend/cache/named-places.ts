/** What the cache knows about the places that somebody named, and what a storage has to say about them. */
import type { Mark } from '#backend/files/look.ts';
import { type Differences, knownAt, type Names } from '#backend/files/names.ts';
import * as places from '#backend/files/places.ts';
import type { NotRead, Now } from '#backend/storage/storage.ts';
import type { Database } from './database.ts';
import { isSame } from './media.ts';
import { inside } from './some.ts';
import { marksIn } from './texts.ts';

/** Whether somebody saw this file before, or one in this folder. */
const isKnown = (db: Database, place: string): boolean =>
  db.one(
    'select 1 where exists (select 1 from texts where place = ?) or exists (select 1 from texts where place >= ? and place < ?)',
    place,
    ...inside(place),
  ) !== undefined;

/** Those of the files of a record that were right in this folder and aren't any more. */
const goneIn = (db: Database, folder: string, now: ReadonlySet<string>): string[] =>
  db
    .all<[string]>('select place from texts where place >= ? and place < ?', ...inside(folder))
    .flat()
    .filter((place) => places.folderOf(place) === folder && !now.has(place));

/** Those that can be a folder in which something changed. When many files change at once, the system can name only that. */
export const foldersIn = (names: Names): string[] =>
  [...names].flatMap(([place, isMoved]) => (!isMoved && places.isIn(place, places.HOME) ? [place] : []));

/** The same places, with what is new, gone or can say something else in these folders, given what is right in each now. */
export function withFolders(
  db: Database,
  names: Names,
  folders: ReadonlyMap<string, readonly string[] | NotRead>,
): Names {
  const all = new Map(names);
  for (const [folder, rows] of folders) {
    if ('code' in rows) continue;
    const now = new Set(rows.map((name) => `${folder}/${name}`));
    const isInRecord = places.recordOf(`${folder}/`) !== undefined;
    for (const place of now)
      if (!isKnown(db, place)) all.set(place, true);
      else if (isInRecord && !places.isEvent(place) && !all.has(place)) all.set(place, false);
    if (isInRecord) for (const place of goneIn(db, folder, now)) all.set(place, true);
  }
  return all;
}

/** The files that somebody saw at these places before, and in those that came or went. */
export function keptAt(db: Database, names: Names): Map<string, Mark> {
  const kept = new Map<string, Mark>();
  for (const [place, isMoved] of names) {
    for (const [one, mark] of marksIn(db, 'where place = ?', place)) kept.set(one, mark);
    if (isMoved)
      for (const [one, mark] of marksIn(db, 'where place >= ? and place < ?', ...inside(place))) kept.set(one, mark);
  }
  return kept;
}

/** Whether the cache still knows the same of all these places. */
export const isStill = (before: ReadonlyMap<string, Mark>, now: ReadonlyMap<string, Mark>): boolean =>
  before.size === now.size && [...before].every(([place, mark]) => isSame(now.get(place), mark));

/** All there is now at these places, and nothing for each file that is gone. */
export const foundAt = (before: ReadonlyMap<string, Mark>, { files, gone }: Now): Map<string, Mark | undefined> =>
  new Map<string, Mark | undefined>([
    ...Array.from(knownAt(before.keys(), gone), (place) => [place, undefined] as const),
    ...files,
  ]);

/** Those of these files whose text somebody has to read first. */
export const unreadIn = (db: Database, found: Differences): string[] =>
  [...found].flatMap(([place, mark]) => {
    if (!mark || !places.isRead(place)) return [];
    const [kept] = db.all<[number, number]>(
      'select size, changed from texts where place = ? and text is not null',
      place,
    );
    return kept && isSame(mark, { size: kept[0], changed: kept[1] }) ? [] : [place];
  });
