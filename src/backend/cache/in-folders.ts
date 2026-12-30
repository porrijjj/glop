/**
 * Says what is another one in the folders that somebody named. When many files change at once, the system can leave out some
 * of them, and still names each folder that they are in.
 */
import { type Dirent, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Differences, Names } from '#backend/files/names.ts';
import * as places from '#backend/files/places.ts';
import { asked } from '#backend/files/shut.ts';
import { lookSome } from '#backend/storage/disk/at-once.ts';
import type { Database } from './database.ts';
import { inside, knownIn } from './some.ts';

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

/** The same places, with what is new, gone or can say something else in these folders. It only helps to find it sooner. */
function withFolders(db: Database, root: string, names: Names): Names {
  const all = new Map(names);
  for (const [folder, isMoved] of names) {
    if (isMoved || !places.isIn(folder, places.HOME)) continue;
    const rows = asked((): readonly Dirent[] => readdirSync(join(root, folder), { withFileTypes: true }));
    if (typeof rows !== 'object') continue; // a file, or gone, or nobody may look into it
    const now = new Set(rows.map(({ name }) => `${folder}/${name}`));
    const isInRecord = places.recordOf(`${folder}/`) !== undefined;
    for (const place of now)
      if (!isKnown(db, place)) all.set(place, true);
      else if (isInRecord && !places.isEvent(place) && !all.has(place)) all.set(place, false);
    if (isInRecord) for (const place of goneIn(db, folder, now)) all.set(place, true);
  }
  return all;
}

/** All that somebody has to know about these places. Nothing was `found` when only a look at everything can tell. */
export function seenAt(
  db: Database,
  root: string,
  names: Names,
): { readonly all: Names; readonly found: Differences | undefined } {
  const all = withFolders(db, root, names);
  return { all, found: lookSome(root, all, (folders) => knownIn(db, folders)) };
}
