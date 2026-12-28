/** Finds where the files of a project aren't what they were, and keeps nobody from the cache meanwhile. */
import { Folders } from '#backend/files/folders.ts';
import type { Mark } from '#backend/files/look.ts';
import type { Names } from '#backend/files/look-some.ts';
import { isAddress } from '#backend/rules/files.ts';
import type { Database, Steps } from './database.ts';
import type { Installed, Seen } from './from.ts';
import { isAnother as isAnotherListed, isSame, type Row } from './media.ts';
import { note } from './notes.ts';
import { isOtherInstalled } from './taking.ts';
import { isAnother } from './texts.ts';

/** So many are compared before somebody else has a turn. */
const PAGE = 1000;
/** With more, it takes less time to take in everything. */
const MOST = 2000;

type Rows = (after: string) => Row[];

/** Files in the order of their places. Others can change them between two pages, since each begins where the last one ended. */
function* pages(rows: Rows): Generator<Row[]> {
  for (let page = rows(''); page.length > 0; page = rows(page.at(-1)?.[0] ?? '')) yield page;
}

/** Those of a table that begin after a place. */
const rowsOf = (db: Database, table: 'texts' | 'compared'): Rows => {
  const sql = `select place, size, changed from ${table} where place > ? order by place limit ?`;
  return (after) => db.all<Row>(sql, after, PAGE);
};

/** Whether only a look at everything together can tell what is another one now. */
const isMore = (db: Database, root: string, installed: Installed): boolean =>
  note(db, 'shut') !== '[]' ||
  db.one("select 1 from sources where mark = '' limit 1") !== undefined ||
  isOtherInstalled(db, root, installed);

interface Around {
  readonly db: Database;
  readonly root: string;
  readonly names: Map<string, boolean>;
}

/** Those of a table that aren't what somebody saw, and those that aren't in it yet. Stops once there are too many. */
function* unlike(
  { db, root, names }: Around,
  table: 'texts' | 'compared',
  seen: ReadonlyMap<string, Mark>,
): Steps<void> {
  let known = 0;
  for (const page of pages(rowsOf(db, table))) {
    for (const [place, size, changed] of page) {
      const now = seen.get(place);
      if (now) known += 1;
      const before = { size: size ?? 0, changed: changed ?? 0 };
      const isGone = now === undefined; // `texts` says so of events too
      const isOther = table === 'texts' ? isAnother(root, place, before, now) : !isGone && !isSame(before, now);
      if (isOther) names.set(place, true);
    }
    if (names.size > MOST) return;
    yield 0;
  }
  if (known === seen.size) return;
  for (const place of seen.keys()) {
    if (db.one(`select 1 from ${table} where place = ?`, place) === undefined) names.set(place, true);
    if (names.size > MOST) return;
    yield 0;
  }
}

/** The files that records list and that are others now. */
function* listed({ db, root, names }: Around, { extensions }: Installed): Steps<void> {
  const folders = new Folders(root, extensions);
  const sql = `select place, size, changed from (select distinct place from listed where place > ? order by place limit ?)
    left join media using (place) order by place`;
  for (const page of pages((after) => db.all<Row>(sql, after, PAGE))) {
    for (const row of page) if (!isAddress(row[0]) && isAnotherListed(folders, row)) names.set(row[0], true);
    yield 0;
  }
}

/**
 * The places where something isn't what is known, given what somebody saw. That can be old by now, so whoever takes them in
 * looks there again. None when it is too much for that, or something else than files changed.
 */
export function* differing(
  db: Database,
  root: string,
  installed: Installed,
  { files, shut, events }: Pick<Seen, 'files' | 'shut' | 'events'>,
): Steps<Names | undefined> {
  if (shut.size > 0 || isMore(db, root, installed)) return undefined;
  const around = { db, root, names: new Map<string, boolean>() };
  yield* unlike(around, 'texts', files);
  if (events && around.names.size <= MOST) yield* unlike(around, 'compared', events);
  if (around.names.size <= MOST) yield* listed(around, installed);
  return around.names.size <= MOST ? around.names : undefined;
}
