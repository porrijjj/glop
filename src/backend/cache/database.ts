/** The only file that knows how the cache is kept. It can be deleted at any time, and is then made again. */
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync, type SQLInputValue, type StatementSync } from 'node:sqlite';
import { folderFor } from '#backend/files/lock.ts';
import { type Carried, carry } from './carried.ts';
import { markOf, NotOurs } from './ours.ts';

export { isDamaged } from '#backend/files/sqlite.ts';
export { isOfNoUse } from './ours.ts';

/** Where that of a project is. */
export const cacheOf = (root: string): string => join(folderFor(root), 'cache.db');

/** Another number makes every cache again. Raise it whenever something in a cache would come out differently. What is known about files has one of its own, see `carried.ts`. */
const FORM = 96;

/**
 * An item is whatever a list can show: a record or an event. Everything lists filter, group or sort by is a fact, one row
 * for each value, so no property needs a column of its own. `changes` says which items each new version touched.
 *
 * `record` is the one an event is about. `called` is the name in small letters, `sort` puts names in order, and `said` has
 * all the words of an item itself, in small letters too. `row` is what else is shown of it. `own` is what others are worked
 * out from, and `worked` what was worked out from others.
 *
 * `names` says which record names which others in its file, and `refers` which ones it only holds for a property, without
 * sitting under them, and for which property that is. `works` has the open work of each user, the newest first, so nobody has
 * to go through all that names one of them. `naming` says the same of every property along which a value is calculated, once all of them are known,
 * with what a record counts as for the one it sits under, which can be only a part of it.
 *
 * `texts` has the saved files of the project, without a text for one that nothing is made from. One that nobody could read
 * has the `code` that says why, and a mark that no file has, so the next look reads it again. Of an event, `real_size` and
 * `real_changed` are what it really had when somebody last made sure that it says just this text. They are in the same row, so
 * nobody can take one of them for sure without the other. `media` is what is
 * known about the files that records list, so none is read again before it changes. `measured` has what the type of a file
 * found out about it, by its fingerprint, and so once for the same file in two places. `websites` has what a website says about
 * the page behind a link. `sources` says which folder each record has, what it
 * was made from, and with `made` whether its items came out the same. Users aren't there, since only the shared files say something about them.
 * `uses` says which steps of which work each record uses, what those said when it was taken in, and whether that is something
 * else by now.
 * `listed` says which files and links each record or its history lists, by their place or their address.
 *
 * An index has all that its query asks for, also the order. SQLite doesn't know how many rows each one saves, so with a choice
 * it can take the one that reads every event of the project to find those of one record. `items_in_order` even has what every
 * list wants to know of its items, since going to each row takes ten times as long, and says it in the same words as the query.
 */
const TABLES = `
  create table items (
    n integer primary key,
    id text not null unique,
    kind text not null,
    type text,
    record text,
    name text not null,
    called text not null,
    sort text not null,
    said text not null,
    row text not null,
    own text,
    worked text not null,
    mark text not null -- the same as long as all that was put in is
  ) strict;
  create index items_in_order on items (kind, sort, id, length(name), row->'$.cover' is not null);
  create index items_of_type on items (type, sort, id, name);
  create index items_by_words on items (kind, said, record);
  create index records_called on items (called, id) where kind <> 'activity';
  create index what_events_say on items (name) where kind = 'activity';
  create index items_of_record on items (record, kind, sort, id);
  create index replies on items (record, row->>'$.comment.answers', sort, id) where row->>'$.comment.answers' is not null;
  create table facts (
    kind text not null,
    property text not null,
    n integer not null,
    place integer not null,
    value any not null,
    primary key (kind, property, n, place)
  ) strict, without rowid;
  create index facts_of_item on facts (n);
  create table names (id text not null, named text not null, primary key (id, named)) strict, without rowid;
  create index names_of_named on names (named, id);
  create table works (
    user text not null,
    at text not null,
    id text not null,
    category text,
    primary key (user, at desc, id)
  ) strict, without rowid;
  create index works_in_progress on works (user) where category = 'in-progress';
  create table refers (
    id text not null,
    named text not null,
    property text not null,
    primary key (id, named, property)
  ) strict, without rowid;
  create index refers_of_named on refers (named, property, id);
  create table naming (
    property text not null,
    named text not null,
    n integer not null,
    counts text,
    primary key (property, named, n)
  ) strict, without rowid;
  create index naming_of_item on naming (n);
  create table texts (
    place text primary key,
    size integer not null,
    changed real not null,
    real_size integer,
    real_changed real,
    text text,
    code text
  ) strict;
  create table media (place text primary key, size integer, changed real, found text) strict;
  create index media_by_mark on media (found->>'$.sha256');
  create table measured (
    mark text not null,
    type text not null,
    version text not null,
    said text not null,
    primary key (mark, type)
  ) strict, without rowid;
  create table websites (link text primary key, said text not null) strict, without rowid;
  create table sources (record text primary key, place text not null, mark text not null, made text not null) strict;
  create table listed (
    record text not null,
    place text not null,
    folded text not null,
    primary key (record, place)
  ) strict, without rowid;
  create table uses (
    id text not null,
    named text not null,
    step text not null,
    says text not null,
    due integer not null,
    primary key (id, named, step)
  ) strict, without rowid;
  create index uses_by_named on uses (named);
  create index uses_due on uses (id) where due = 1;
  create index listed_by_folded on listed (folded, record);
  create index listed_by_place on listed (place, record);
  create table changes (version integer not null, n integer not null, primary key (version, n)) strict, without rowid;
  create table notes (name text primary key, value text not null) strict, without rowid;
`;

/** How `listed` finds a place: the same for all names that Windows takes for one, whatever capitals a record and the system write them with. */
export const folded = (place: string): string => place.toUpperCase();

export type Value = SQLInputValue;
/** What is saved as a fact. */
export type Fact = string | number;

/** What was put in as JSON. */
// oxlint-disable-next-line typescript/no-unsafe-type-assertion, typescript/no-unnecessary-type-parameters -- only our own code wrote it, in this form
export const unpacked = <Of>(text: string): Of => JSON.parse(text) as Of;

/** Everything else in this program stands still meanwhile, so whoever has more time tries again. */
const PATIENCE = 50;

/** Deletes a cache with the files SQLite keeps beside it. */
export function deleteCache(place: string): void {
  for (const end of ['', '-wal', '-shm', '-journal']) rmSync(place + end, { force: true });
}

/**
 * A change that can rest between two steps, so that whoever waits for it can do something else meanwhile. A rest only says what
 * it has to wait for, if anything. How much is done is up to `Done`.
 */
export type Steps<Of> = Generator<Promise<void> | void, Of>;

/** Rests until there is an answer. */
export function* answered<Of>(answer: Promise<Of>): Steps<Of> {
  const said: Of[] = [];
  yield answer.then((one) => void said.push(one));
  const [one] = said;
  if (said.length === 0) throw new Error('Nobody waited for an answer');
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it can be undefined itself
  return one as Of;
}

/** Does all of it without a rest, so it can't be anything that has to wait for an answer. */
export function atOnce<Of>(steps: Steps<Of>): Of {
  let step = steps.next();
  while (step.done !== true) step = steps.next();
  return step.value;
}

export class Database {
  readonly #file: DatabaseSync;
  readonly #statements = new Map<string, StatementSync>();

  /** Opens a cache. Without a place it is only kept in memory. A new one starts with what is `carried` into it. */
  constructor(place?: string, carried?: Carried) {
    this.#file = new DatabaseSync(place ?? ':memory:', { timeout: PATIENCE });
    try {
      this.#prepare(place, carried);
    } catch (error) {
      this.close();
      throw error;
    }
  }

  #prepare(place: string | undefined, carried: Carried | undefined): void {
    // In this order, because changing the journal waits for the disk until it is told not to
    this.#file.exec('pragma synchronous = off; pragma journal_mode = wal');
    this.#together('begin immediate', () => {
      const mark = place === undefined ? 0 : markOf(place);
      if (this.one('select count(*) from sqlite_schema') === 0) {
        this.#file.exec(TABLES);
        carry(this.#file, carried); // at once with the rest, so that nobody ever has half of it
        this.#file.exec(`pragma user_version = ${FORM}; pragma application_id = ${mark}`);
      } else if (this.one('pragma user_version') !== FORM || this.one('pragma application_id') !== mark)
        throw new NotOurs();
    });
  }

  #statement(sql: string): StatementSync {
    const known = this.#statements.get(sql) ?? this.#file.prepare(sql);
    known.setReturnArrays(true);
    this.#statements.set(sql, known);
    return known;
  }

  /** Every row, as a list of its values. */
  all<Row extends readonly Value[]>(sql: string, ...values: readonly Value[]): Row[] {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only our own SQL decides what comes back
    return this.#statement(sql).all(...values) as unknown as Row[];
  }

  /** The first value of the first row. */
  one(sql: string, ...values: readonly Value[]): Value | undefined {
    return this.all(sql, ...values)[0]?.[0];
  }

  run(sql: string, ...values: readonly Value[]): void {
    this.#statement(sql).run(...values);
  }

  /** All of it happens or nothing does, and nobody else changes anything meanwhile. */
  change = <Of>(work: () => Of): Of => this.#together('begin immediate', work);

  /** The same in steps. Nobody may use this connection between them, since whatever they did would be a part of it. */
  *changing<Of>(work: () => Steps<Of>): Steps<Of> {
    this.#file.exec('begin immediate');
    try {
      const done = yield* work();
      this.#file.exec('commit');
      return done;
    } finally {
      if (this.#file.isTransaction) this.#file.exec('rollback'); // also when nobody goes on with it
    }
  }

  /** Sees everything as it is at one moment, also while somebody else changes it. */
  read = <Of>(work: () => Of): Of => this.#together('begin', work);

  #together<Of>(begin: string, work: () => Of): Of {
    this.#file.exec(begin);
    try {
      const done = work();
      this.#file.exec('commit');
      return done;
    } catch (error) {
      if (this.#file.isTransaction) this.#file.exec('rollback');
      throw error;
    }
  }

  get isOpen(): boolean {
    return this.#file.isOpen;
  }

  close(): void {
    this.#file.close();
  }
}
