/** Finds what is another one now without the system ever naming it. There is little of that, so it takes a moment. */
import type { Names } from '#backend/files/names.ts';
import { isSame, type Mark, SKIP } from '#backend/files/look.ts';
import { isAddress } from '#backend/rules/files.ts';
import { type Database, folded, type Steps } from './database.ts';
import type { Taking } from './how.ts';
import { isAnyBroughtChanged, othersIn, type Row } from './marks.ts';
import { note } from './notes.ts';
import { inside, sharedIn } from './some.ts';
import { hashOfInstalled } from './taking.ts';

/** Whether there is something new to take in outside of the project. */
export const isOtherInstalled = (project: Taking): boolean =>
  note(project.db, 'installed') !== hashOfInstalled(project.installed) || isAnyBroughtChanged(project);

/** Whether only a look at everything together can tell what is another one now. */
export const isMore = (project: Taking): boolean =>
  note(project.db, 'shut') !== '[]' ||
  project.db.one("select 1 from sources where mark = '' limit 1") !== undefined ||
  isOtherInstalled(project);

const LISTED = 'select distinct listed.place, size, changed from listed left join media using (place)';
/** In the folders of other tools, where so much changes that nobody listens. */
const IN_SKIPPED = Array.from(SKIP)
  .map((name) => `instr('/' || folded || '/', '/${folded(name)}/') > 0`)
  .join(' or ');

/** Those in folders outside of the project. An address has a colon too. */
const OUTSIDE = "instr(listed.place, ':') > 0 and instr(listed.place, '://') = 0";

/** Those, as they were taken in. */
export const outsideIn = (db: Database): Row[] => db.all<Row>(`${LISTED} where ${OUTSIDE}`);

/** Listed files that nobody hears of. `left` are the places that a look leaves out. */
function* listedIn(db: Database, left: Iterable<string>): Iterable<Row> {
  yield* db.all<Row>(`${LISTED} where ${IN_SKIPPED} or (${OUTSIDE})`);
  // Whoever kept one from being opened can let go of it without changing it
  yield* db.all<Row>('select place, size, changed from media where size = -1');
  for (const place of left)
    yield* db.all<Row>(
      `${LISTED} where folded = ? or (folded >= ? and folded < ?)`,
      folded(place),
      ...inside(folded(place)),
    );
}

/** A file that a record lists as it was taken in. None for one that nobody could open, since `unsaid` always says it. */
export const seenLast = (db: Database, place: string): Row | undefined =>
  db.all<Row>('select place, size, changed from media where place = ? and size is not -1', place)[0];

/** Has these files read again, like those that nobody could open the last time. Until then everybody sees what was in them. */
export const doubt = (db: Database, places: Iterable<string>): void =>
  db.change(() => {
    for (const place of places) db.run('update media set size = -1, changed = 0 where place = ?', place);
  });

/** The places of these. None when only a look at everything can tell. */
export function* unsaid(project: Taking, left: Iterable<string>): Steps<Names | undefined> {
  if (isMore(project)) return undefined;
  const { db } = project;
  // Nobody hears either when one that all records share can be opened again, and they are few
  const shared = Array.from(sharedIn(db), ([place, { size, changed }]): Row => [place, size, changed]);
  const all = [...listedIn(db, left), ...shared].filter(([place]) => !isAddress(place));
  const others = yield* othersIn(project, all);
  return new Map(others.map((place) => [place, true]));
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
