/** Makes the items of every record whose files changed, and takes out those of records that are gone. */
import { type Found, type FoundAsset, nested, type Outline } from '#backend/files/look.ts';
import { assetItems } from './assets.ts';
import { hashOf } from './content.ts';
import { type Database, folded, type Steps } from './database.ts';
import type { From } from './from.ts';
import type { Item } from './item.ts';
import { Keep } from './keep.ts';
import { helpIn, helpItem, userItems } from './made/others.ts';
import { told } from './made/unreadable.ts';
import { taskItems } from './tasks.ts';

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

export class Records {
  readonly #db: Database;
  readonly #from: From;
  readonly #keep: Keep;
  readonly #before: ReadonlyMap<string, Source>;
  /** The files that a record listed before and doesn't any more. */
  readonly dropped: string[] = [];

  /** `before` has at least those that `take` can find. */
  constructor(db: Database, from: From, before: ReadonlyMap<string, Source>) {
    this.#db = db;
    this.#from = from;
    this.#keep = new Keep(db, from.setup.calculations);
    this.#before = before;
  }

  /** Makes a record again if a file of it is another one, or anything all records share. */
  *#record<Of extends Found & Partial<FoundAsset>>(
    found: Of,
    shared: string,
    itemsOf: (found: Of, from: From) => Item[],
  ): Steps<void> {
    const { texts } = this.#from;
    const { id, files } = found;
    const from = [...files, String(found.folder), ...(found.shut ?? [])];
    const mark = hashOf([shared, texts.markOf(from), texts.shutIn(found.place)].join('\n'));
    yield* this.#made(
      { id, place: found.place },
      mark,
      () => itemsOf(found, this.#from),
      () => (texts.markOf(files) === '' ? '' : mark), // read again the next time
    );
  }

  /** `mark` says what it is made from besides the files it lists, and `known` the same once it is made. */
  *#made(
    { id, place = '' }: { id: string; place?: string },
    mark: string,
    itemsOf: () => Item[],
    known = () => mark,
  ): Steps<void> {
    const { media } = this.#from;
    const { contents } = media;
    const before = this.#before.get(id);
    if (before?.mark === mark && !before.listed.some(media.isChanged)) return;
    if (!contents.isAside) contents.rested();
    let items = itemsOf();
    if (contents.isUnread && contents.isAside) return; // all of it is thrown away, but the others say what else to read
    while (contents.isUnread) {
      yield* contents.read();
      items = itemsOf();
    }
    const made = hashOf(JSON.stringify(items));
    if (made !== before?.made) {
      for (const item of items) this.#keep.put(item);
      this.#keep.only(id, new Set(items.map((item) => item.id)));
    }
    this.#db.run('insert or replace into sources values (?, ?, ?, ?)', id, place, known(), made);
    this.#list(id, before?.listed ?? [], media.asked());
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

  /** Everyone on the team, when the shared files changed. */
  users(): void {
    const items = userItems(this.#from.setup);
    for (const item of items) this.#keep.put(item);
    const ids = new Set(items.map(({ id }) => id));
    const before = this.#db.all<[string]>("select id from items where kind in ('team', 'left')");
    for (const [id] of before) if (!ids.has(id)) this.#keep.only(id, new Set());
  }

  /** Every record there is now. Gives what is wrong between them. */
  *take(found: Outline, shared: string): Steps<string[]> {
    const { setup } = this.#from;
    const help = helpIn(setup);
    yield* this.#records(found, shared);
    for (const one of help)
      yield* this.#made(one, hashOf(shared), () => [helpItem(one, setup.collections, this.#from)]);
    this.#forget(found, new Set(help.map(({ id }) => id)));
    return [...told(found.problems), ...this.#nested(found.assets)];
  }

  /** Only these, which all have nothing to do with any others. Whatever else there was `before` is gone. */
  *takeSome(found: Outline, shared: string): Steps<void> {
    yield* this.#records(found, shared);
    this.#forget(found, new Set());
  }

  *#records({ tasks, assets }: Outline, shared: string): Steps<void> {
    let done = 0;
    const share = () => (done += 1) / (tasks.size + assets.size);
    for (const found of tasks.values()) {
      yield* this.#record(found, shared, taskItems);
      yield share();
    }
    for (const found of assets.values()) {
      yield* this.#record(found, shared, assetItems);
      yield share();
    }
  }

  #forget({ tasks, assets }: Outline, others: ReadonlySet<string>): void {
    for (const [id, { listed }] of this.#before) {
      if (tasks.has(id) || assets.has(id) || others.has(id)) continue;
      this.#keep.only(id, new Set());
      this.#db.run('delete from sources where record = ?', id);
      this.#db.run('delete from listed where record = ?', id);
      this.dropped.push(...listed);
    }
  }

  /** Folders that somebody moved into the one of another asset. Those of a deleted one are nobody's. */
  #nested(assets: ReadonlyMap<string, FoundAsset>): string[] {
    const isDeleted = (id: string) =>
      this.#db.one("select id from items where id = ? and kind = 'deleted'", id) !== undefined;
    return nested(assets)
      .filter(({ ids }) => !ids.some(isDeleted))
      .map(
        ({ folder, around }) => `${folder}: nested inside another asset folder (${around}). Move one of the assets out`,
      );
  }

  /** What follows for other records. Gives every item that is another one now. */
  finish(): ReadonlySet<number> {
    if (!this.#keep.isDone) this.#keep.workOut();
    return this.#keep.changed;
  }
}
