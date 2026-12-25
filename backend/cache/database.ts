/** The only file that knows SQLite. Its cache can be deleted at any time, and is then made again. */
import { rmSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue, type StatementSync } from 'node:sqlite';
import { Refused } from './refused.ts';

/** Another number makes every cache again. Raise it whenever something in a cache would come out differently. */
const FORM = 4;

/**
 * An item is whatever a list can show: a record or an event. Everything lists filter, group or sort by is a fact, one row
 * for each value, so no property needs a column of its own. `changes` says which items each new version touched.
 *
 * `area` is empty for what belongs to none, and `record` is the one an event is about. `called` is the name in small
 * letters, `sort` puts names in order, and `said` has all the words of an item itself, in small letters too. `row` is what
 * else is shown of it. `own` is what others are worked out from, and `worked` what was worked out from others.
 *
 * `names` says which record names which others in its file.
 *
 * `texts` has the saved files of the project, without a text for one that nothing is made from, and `media` what is
 * known about the files that records list, so none is read again before it changes. `measured` has what the type of a file
 * found out about it, by its fingerprint, and so once for the same file in two places. `sources` says what each record was made
 * from, and with `made` whether its items came out the same. Items without a record there are made from the shared files.
 * `listed` says which files and links each record or its history lists, by their place or their address.
 */
const TABLES = `
  create table items (
    n integer primary key,
    id text not null unique,
    kind text not null,
    area text not null,
    type text,
    record text,
    name text not null,
    called text not null,
    sort text not null,
    said text not null,
    row text not null,
    own text,
    worked text not null
  ) strict;
  create index items_in_order on items (kind, sort, id, area);
  create index items_of_type on items (type, sort, id, name);
  create index items_by_words on items (kind, said, record);
  create index records_called on items (called, id) where kind <> 'activity';
  create index items_of_record on items (record);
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
  create table texts (place text primary key, size integer not null, changed real not null, text text) strict;
  create table media (place text primary key, size integer, changed real, found text) strict;
  create index media_by_mark on media (found->>'$.sha256');
  create table measured (
    mark text not null,
    type text not null,
    version integer not null,
    said text not null,
    primary key (mark, type)
  ) strict, without rowid;
  create table sources (record text primary key, mark text not null, made text not null) strict;
  create table listed (record text not null, place text not null, primary key (record, place)) strict, without rowid;
  create index listed_by_place on listed (place, record);
  create table changes (version integer not null, n integer not null, primary key (version, n)) strict, without rowid;
  create table notes (name text primary key, value text not null) strict, without rowid;
`;

export type Value = SQLInputValue;
/** What is saved as a fact. A link is JSON, a list of its name and its address. */
export type Fact = string | number;

/** What was put in as JSON. */
// oxlint-disable-next-line typescript/no-unsafe-type-assertion, typescript/no-unnecessary-type-parameters -- only our own code wrote it, in this form
export const unpacked = <Of>(text: string): Of => JSON.parse(text) as Of;

/** Whether SQLite says one of these. The last two digits of its number, in the base it counts in, are the kind of error. */
const isOneOf = (kinds: readonly number[]) => (error: unknown) =>
  error instanceof Error && 'errcode' in error && kinds.includes(Number(error.errcode) % 256);

/** Whether a cache can only be made again, such as after somebody cut its file short, or put something else in its place. */
export const isDamaged = isOneOf([11, 26]);
/** Whether another program writes in it right now. */
export const isBusy = isOneOf([5]);
/** Everything else in this program stands still meanwhile, so whoever has more time tries again. */
const PATIENCE = 50;

/** Deletes a cache with the files SQLite keeps beside it. */
export function deleteCache(place: string): void {
  for (const end of ['', '-wal', '-shm']) rmSync(place + end, { force: true });
}

/**
 * A change that can rest between two steps, so that whoever waits for it can do something else meanwhile. After each it says
 * how much of it is done, from 0 to 1.
 */
export type Steps<Of> = Generator<number, Of>;

/** Does all of it without a rest. */
export function atOnce<Of>(steps: Steps<Of>): Of {
  let step = steps.next();
  while (step.done !== true) step = steps.next();
  return step.value;
}

export class Database {
  readonly #file: DatabaseSync;
  readonly #statements = new Map<string, StatementSync>();

  /** Opens a cache. Without a place it is only kept in memory. */
  constructor(place = ':memory:') {
    this.#file = new DatabaseSync(place, { timeout: PATIENCE });
    try {
      this.#prepare();
    } catch (error) {
      this.close();
      throw error;
    }
  }

  #prepare(): void {
    this.#file.exec('pragma journal_mode = wal; pragma synchronous = off');
    this.#together('begin immediate', () => {
      if (this.#isOurs()) return;
      for (const [table] of this.all<[string]>("select name from sqlite_schema where type = 'table'"))
        this.#file.exec(`drop table ${table}`);
      this.#file.exec(TABLES);
      this.#file.exec(`pragma user_version = ${FORM}`);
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
  change = <Of>(work: () => Of): Of => this.#together('begin immediate', () => this.#asOurs(work));

  /** The same in steps. Nobody may use this connection between them, since whatever they did would be a part of it. */
  *changing<Of>(work: () => Steps<Of>): Steps<Of> {
    this.#file.exec('begin immediate');
    try {
      const done = yield* this.#asOurs(work);
      this.#file.exec('commit');
      return done;
    } finally {
      if (this.#file.isTransaction) this.#file.exec('rollback'); // also when nobody goes on with it
    }
  }

  /** Sees everything as it is at one moment, also while somebody else changes it. */
  read = <Of>(work: () => Of): Of => this.#together('begin', () => this.#asOurs(work));

  #isOurs = (): boolean => this.one('pragma user_version') === FORM;

  /** Another version of glop can have made the cache again since this program opened it. */
  #asOurs<Of>(work: () => Of): Of {
    if (!this.#isOurs()) throw new Refused('Another version of glop has opened this project, so start this one again');
    return work();
  }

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

  close(): void {
    this.#file.close();
  }
}
