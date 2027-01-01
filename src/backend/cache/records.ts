/** Makes the items of every record whose files changed, and takes out those of records that are gone. */
import { type Found, nested, type Outline } from '#backend/files/look.ts';
import { hashOf } from '#backend/rules/hash.ts';
import { type Database, folded, type Steps } from './database.ts';
import type { From } from './from.ts';
import type { Item } from './item.ts';
import { Keep } from './keep.ts';
import { guideItem, helpIn, helpItem, userItems } from './made/others.ts';
import { told } from './made/unreadable.ts';
import { dueUsing, isDue, Uses } from './uses.ts';
import { workItems } from './work.ts';

/** So many records wait together for the files that they list. */
const MANY = 200;

export interface Source {
  /** The folder of the record. A help has none. */
  readonly place: string;
  readonly mark: string;
  /** The files it lists. */
  readonly listed: readonly string[];
  /** The same as long as its items are. */
  readonly made: string;
}

/** What each record was made from the last time, or only those with these IDs. */
export function sourcesIn(db: Database, ids?: Iterable<string>): Map<string, Source> {
  const only = ids && JSON.stringify([...ids]);
  const where = only === undefined ? '' : 'where record in (select value from json_each(?))';
  const values = only === undefined ? [] : [only];
  const listed = Map.groupBy(
    db.all<[string, string]>(`select record, place from listed ${where}`, ...values),
    ([record]) => record,
  );
  const rows = db.all<[string, string, string, string]>(
    `select record, place, mark, made from sources ${where}`,
    ...values,
  );
  return new Map(
    rows.map(([record, place, mark, made]) => [
      record,
      { place, mark, made, listed: (listed.get(record) ?? []).map(([, one]) => one) },
    ]),
  );
}

/** The records that somebody takes in. */
export interface Its {
  /** Those that are there now. */
  readonly outlined: Outline;
  /** What there was of them, and also of any that are gone. */
  readonly before: ReadonlyMap<string, Source>;
}

export class Records {
  readonly #db: Database;
  readonly #from: From;
  readonly #keep: Keep;
  readonly #uses: Uses;
  /** What each was made from the last time, which can also be just now, as for one that is taken in twice. */
  readonly #before: Map<string, Source>;
  readonly #outlined: Outline;
  /** The files that a record listed before and doesn't any more. */
  readonly dropped: string[] = [];

  constructor(db: Database, from: From, { outlined, before }: Its) {
    this.#db = db;
    this.#from = from;
    this.#keep = new Keep(db, from.setup.calculations);
    this.#uses = new Uses(db, from);
    this.#before = new Map(before);
    this.#outlined = outlined;
  }

  /** Makes a record again if a file of it is another one, or anything all records share. */
  #record(found: Found, shared: string): boolean {
    const { texts } = this.#from;
    const { id, files } = found;
    const from = [...files, String(found.folder), ...(found.shut ?? [])];
    const mark = hashOf([shared, texts.markOf(from), texts.shutIn(found.place)].join('\n'));
    return this.#made(
      { id, place: found.place, isNews: files.some((place) => texts.changed.has(place)) || isDue(this.#db, id) },
      mark,
      () => workItems(found, this.#from),
      () => (texts.markOf(files) === '' ? '' : mark), // read again the next time
    );
  }

  /**
   * `mark` says what it is made from besides the files it lists, and `known` the same once it is made. With `isNews`, it is made
   * again whatever that says, so nobody ever takes in a file without the record that it belongs to. Says no when somebody has to
   * ask for a file first.
   */
  #made(
    { id, place = '', isNews = false }: { id: string; place?: string; isNews?: boolean },
    mark: string,
    itemsOf: () => Item[],
    known = () => mark,
  ): boolean {
    const { media } = this.#from;
    const before = this.#before.get(id);
    if (before?.mark === mark && !isNews && !before.listed.some(media.isChanged)) return true;
    const items = media.contents.sure(itemsOf);
    const listed = media.asked();
    if (!items) return false;
    const made = hashOf(JSON.stringify(items));
    if (made !== before?.made) {
      for (const item of items) this.#keep.put(item);
      this.#keep.only(id, new Set(items.map((item) => item.id)));
    }
    const now = { place, mark: known(), made, listed };
    this.#db.run('insert or replace into sources values (?, ?, ?, ?)', id, place, now.mark, made);
    this.#list(id, before?.listed ?? [], now.listed);
    this.#before.set(id, now);
    this.#uses.keep(id, items.find((item) => item.id === id)?.uses);
    return true;
  }

  /**
   * Makes each of these. A first look waits for the files of some of them at a time. Everybody else goes on without, since all of
   * it is thrown away then, but the others say what else to ask for.
   */
  *#each<One>(all: Iterable<One>, make: (one: One) => boolean): Steps<void> {
    const { contents } = this.#from.media;
    let waiting: One[] = [];
    const again = function* again() {
      yield contents.fetch();
      const left: One[] = [];
      for (const one of waiting) {
        if (!make(one)) left.push(one);
        yield;
      }
      waiting = left;
    };
    for (const one of all) {
      if (!make(one) && contents.done) waiting.push(one);
      if (waiting.length >= MANY) yield* again();
      yield;
    }
    while (waiting.length > 0) yield* again();
  }

  /** Remembers which files a record lists now. */
  #list(id: string, before: readonly string[], now: readonly string[]): void {
    const [old, own] = [new Set(before), new Set(now)];
    for (const place of old.difference(own)) {
      this.#db.run('delete from listed where record = ? and place = ?', id, place);
      this.dropped.push(place);
    }
    for (const place of own.difference(old))
      this.#db.run('insert into listed values (?, ?, ?)', id, place, folded(place));
  }

  /** Every user, when the shared files changed. */
  users(): void {
    const items = userItems(this.#from.setup);
    for (const item of items) this.#keep.put(item);
    const ids = new Set(items.map(({ id }) => id));
    const before = this.#db.all<[string]>("select id from items where kind = 'team'");
    for (const [id] of before) if (!ids.has(id)) this.#keep.only(id, new Set());
  }

  /** Every record there is now. Gives what is wrong between them. */
  *take(shared: string): Steps<string[]> {
    const found = this.#outlined;
    const { setup } = this.#from;
    const help = helpIn(setup);
    yield* this.#records(found.records.values(), shared);
    const hash = hashOf(shared);
    yield* this.#each(help, (one) => this.#made(one, hash, () => [helpItem(one, setup.collections, this.#from)]));
    const guides = hashOf(JSON.stringify([shared, setup.guides])); // since each can lead to any other
    yield* this.#each(setup.guides, (one) => this.#made(one, guides, () => [guideItem(one, setup.guides, this.#from)]));
    this.#forget(new Set([...help, ...setup.guides].map(({ id }) => id)));
    yield* this.#dueUsing(shared);
    return [...told(found.problems), ...this.#nested(found.records)];
  }

  /** Only these, which all have nothing to do with any others. Whatever else there was `before` is gone. */
  *takeSome(shared: string): Steps<void> {
    yield* this.#records(this.#outlined.records.values(), shared);
    this.#forget(new Set());
  }

  /** Those that are due by now because of what they use. Nobody waits for only one record here, so they come along. */
  *#dueUsing(shared: string): Steps<void> {
    const done = new Set<string>();
    const due = () => dueUsing(this.#db).filter((id) => !done.has(id));
    for (let ids = due(); ids.length > 0; ids = due()) {
      for (const id of ids) done.add(id);
      yield* this.#records(
        ids.flatMap((id) => this.#outlined.records.get(id) ?? []),
        shared,
      );
    }
  }

  *#records(all: Iterable<Found>, shared: string): Steps<void> {
    const { done } = this.#from.media.contents;
    yield* this.#each(all, (found) => {
      const isMade = this.#record(found, shared);
      if (isMade) done?.did('record');
      return isMade;
    });
  }

  #forget(others: ReadonlySet<string>): void {
    const { records } = this.#outlined;
    for (const [id, { listed }] of this.#before) {
      if (records.has(id) || others.has(id)) continue;
      this.#keep.only(id, new Set());
      this.#db.run('delete from sources where record = ?', id);
      this.#db.run('delete from listed where record = ?', id);
      this.#uses.keep(id);
      this.dropped.push(...listed);
    }
  }

  /** Folders that somebody moved into the one of another record. Those of a deleted one are nobody's. */
  #nested(records: ReadonlyMap<string, Found>): string[] {
    const isDeleted = (id: string) =>
      this.#db.one("select id from items where id = ? and kind = 'deleted'", id) !== undefined;
    return nested(records)
      .filter(({ ids }) => !ids.some(isDeleted))
      .map(
        ({ folder, around }) =>
          `${folder}: nested inside the folder of another record (${around}). Move one of them out`,
      );
  }

  /** What follows for other records. Gives every item that is another one now. */
  *finish(): Steps<ReadonlySet<number>> {
    if (!this.#keep.isDone) yield* this.#keep.workOut();
    return this.#keep.changed;
  }
}
