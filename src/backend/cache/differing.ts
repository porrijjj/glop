/** Finds where the files of a project aren't what they were, and keeps nobody from the cache meanwhile. */
import { Folders } from '#backend/files/folders.ts';
import type { Mark } from '#backend/files/look.ts';
import type { Names } from '#backend/files/names.ts';
import { isAddress } from '#backend/rules/files.ts';
import type { Database, Steps } from './database.ts';
import type { Installed } from './from.ts';
import type { Seen } from './take-whole.ts';
import { isAnother as isAnotherListed, isSame, type Row } from './media.ts';
import { isMore } from './unsaid.ts';

/** So many are compared before somebody else has a turn. */
const PAGE = 1000;
/** With more, it takes less time to take in everything, unless somebody takes them in a few at a time. */
const MOST = 2000;

type Rows = (after: string) => Row[];

/** Files in the order of their places. Others can change them between two pages, since each begins where the last one ended. */
function* pages(rows: Rows): Generator<Row[]> {
  for (let page = rows(''); page.length > 0; page = rows(page.at(-1)?.[0] ?? '')) yield page;
}

const textsOf =
  (db: Database): Rows =>
  (after) =>
    db.all<Row>('select place, size, changed from texts where place > ? order by place limit ?', after, PAGE);

interface Around {
  readonly db: Database;
  readonly root: string;
  readonly names: Map<string, boolean>;
  readonly most: number;
}

/** Those that aren't what somebody saw, and those that aren't known yet. Stops once there are too many. */
function* unlike({ db, names, most }: Around, seen: ReadonlyMap<string, Mark>): Steps<void> {
  let known = 0;
  for (const page of pages(textsOf(db))) {
    for (const [place, size, changed] of page) {
      const now = seen.get(place);
      if (now) known += 1;
      const before = { size: size ?? 0, changed: changed ?? 0 };
      if (!isSame(before, now)) names.set(place, true);
    }
    if (names.size > most) return;
    yield;
  }
  if (known === seen.size) return;
  for (const place of seen.keys()) {
    if (db.one('select 1 from texts where place = ?', place) === undefined) names.set(place, true);
    if (names.size > most) return;
    yield;
  }
}

/** The events that have other real marks than when somebody last made sure what they say. */
function* corrected({ db, names, most }: Around, events: ReadonlyMap<string, Mark>): Steps<void> {
  const sql =
    'select place, real_size, real_changed from texts where place > ? and text is not null order by place limit ?';
  for (const page of pages((after) => db.all<Row>(sql, after, PAGE))) {
    for (const [place, size, changed] of page) {
      const now = events.get(place);
      if (now && !isSame({ size: size ?? 0, changed: changed ?? 0 }, now)) names.set(place, true);
    }
    if (names.size > most) return;
    yield;
  }
}

/** The files that records list and that are others now. */
function* listed({ db, root, names }: Around, { extensions }: Installed): Steps<void> {
  const folders = new Folders(root, extensions);
  const sql = `select place, size, changed from (select distinct place from listed where place > ? order by place limit ?)
    left join media using (place) order by place`;
  for (const page of pages((after) => db.all<Row>(sql, after, PAGE))) {
    for (const row of page) if (!isAddress(row[0]) && isAnotherListed(folders, row)) names.set(row[0], true);
    yield;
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
  { files, shut, events }: Seen,
  most = MOST,
): Steps<Names | undefined> {
  if (shut.size > 0 || isMore(db, root, installed)) return undefined;
  const around = { db, root, names: new Map<string, boolean>(), most };
  yield* unlike(around, files);
  if (events && around.names.size <= most) yield* corrected(around, events);
  if (around.names.size <= most) yield* listed(around, installed);
  return around.names.size <= most ? around.names : undefined;
}
