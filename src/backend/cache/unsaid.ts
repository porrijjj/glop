/** Finds what is another one now without the system ever naming it. There is little of that, so it takes a moment. */
import { Folders } from '#backend/files/folders.ts';
import type { Names } from '#backend/files/look-some.ts';
import { type Mark, SKIP } from '#backend/files/look.ts';
import { isAddress } from '#backend/rules/files.ts';
import { type Database, folded } from './database.ts';
import type { Installed } from './from.ts';
import { isAnother, isAnyBroughtChanged, isSame, type Row } from './media.ts';
import { note } from './notes.ts';
import { inside, sharedIn } from './some.ts';
import { hashOfInstalled } from './taking.ts';

/** Whether there is something new to take in outside of the project. */
export const isOtherInstalled = (db: Database, root: string, installed: Installed): boolean =>
  note(db, 'installed') !== hashOfInstalled(installed) || isAnyBroughtChanged(db, root, installed);

/** Whether only a look at everything together can tell what is another one now. */
export const isMore = (db: Database, root: string, installed: Installed): boolean =>
  note(db, 'shut') !== '[]' ||
  db.one("select 1 from sources where mark = '' limit 1") !== undefined ||
  isOtherInstalled(db, root, installed);

const LISTED = 'select distinct listed.place, size, changed from listed left join media using (place)';
/** In the folders of other tools, where so much changes that nobody listens. */
const IN_SKIPPED = Array.from(SKIP)
  .map((name) => `instr('/' || folded || '/', '/${folded(name)}/') > 0`)
  .join(' or ');

/** Listed files that nobody hears of. `left` are the places that a look leaves out. */
function* listedIn(db: Database, left: Iterable<string>): Iterable<Row> {
  yield* db.all<Row>(`${LISTED} where ${IN_SKIPPED}`);
  // Whoever kept one from being opened can let go of it without changing it
  yield* db.all<Row>('select place, size, changed from media where size = -1');
  for (const place of left)
    yield* db.all<Row>(
      `${LISTED} where folded = ? or (folded >= ? and folded < ?)`,
      folded(place),
      ...inside(folded(place)),
    );
}

/**
 * Whether a file that a record lists is another one than what was taken in. One that nobody could open doesn't count, since
 * `unsaid` always says it.
 */
export function isOther({ db, folders }: { readonly db: Database; readonly folders: Folders }, place: string): boolean {
  const [row] = db.all<Row>('select place, size, changed from media where place = ? and size is not -1', place);
  return row !== undefined && isAnother(folders, row);
}

/** The places of these. None when only a look at everything can tell. */
export function unsaid(db: Database, root: string, installed: Installed, left: Iterable<string>): Names | undefined {
  if (isMore(db, root, installed)) return undefined;
  const folders = new Folders(root, installed.extensions);
  // Nobody hears either when one that all records share can be opened again, and they are few
  const shared = Array.from(sharedIn(db), ([place, { size, changed }]): Row => [place, size, changed]);
  const all = [...listedIn(db, left), ...shared].filter(([place]) => !isAddress(place));
  return new Map(all.filter((row) => isAnother(folders, row)).map(([place]) => [place, true]));
}

/** How many bytes nobody has read yet of files that now have these sizes and dates. */
export function unreadBytes(db: Database, files: ReadonlyMap<string, Mark>): number {
  const read = new Map(
    db
      .all<[string, number, number]>('select place, size, changed from media where found is not null')
      .map(([place, size, changed]) => [place, { size, changed }]),
  );
  return Array.from(files, ([place, mark]) => (isSame(read.get(place), mark) ? 0 : mark.size)).reduce(
    (sum, size) => sum + size,
    0,
  );
}
