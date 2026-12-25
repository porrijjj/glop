/** Makes the items of every record whose files changed, and takes out those of records that are gone. */
import { type Found, type FoundAsset, nested, outline } from '#backend/files/look.ts';
import { assetItems } from './assets.ts';
import { hashOf } from './content.ts';
import type { Database, Steps } from './database.ts';
import type { From } from './from.ts';
import type { Item } from './item.ts';
import { Keep } from './keep.ts';
import { helpIn, helpItem, userItems } from './made/others.ts';
import { told } from './made/unreadable.ts';
import { taskItems } from './tasks.ts';

export interface Source {
  readonly mark: string;
  /** The files it lists. */
  readonly listed: readonly string[];
  /** The same as long as its items are. */
  readonly made: string;
}

/** What each record was made from the last time. */
export function sourcesIn(db: Database): Map<string, Source> {
  const listed = Map.groupBy(db.all<[string, string]>('select record, place from listed'), ([record]) => record);
  const rows = db.all<[string, string, string]>('select record, mark, made from sources');
  return new Map(
    rows.map(([record, mark, made]) => [
      record,
      { mark, made, listed: (listed.get(record) ?? []).map(([, place]) => place) },
    ]),
  );
}

export class Records {
  readonly #db: Database;
  readonly #from: From;
  readonly #keep: Keep;
  readonly #before: ReadonlyMap<string, Source>;

  constructor(db: Database, from: From, before: ReadonlyMap<string, Source>) {
    this.#db = db;
    this.#from = from;
    this.#keep = new Keep(db);
    this.#before = before;
  }

  /** Makes a record again if a file of it is another one, or anything all records share. */
  *#record<Of extends Found>(found: Of, shared: string, itemsOf: (found: Of, from: From) => Item[]): Steps<void> {
    const { texts } = this.#from;
    const { id, files } = found;
    const from = 'folder' in found ? [...files, String(found.folder)] : files;
    const mark = hashOf(`${shared}\n${texts.markOf(from)}`);
    yield* this.#made(
      id,
      mark,
      () => itemsOf(found, this.#from),
      () => (texts.markOf(files) === '' ? '' : mark), // read again the next time
    );
  }

  /** `mark` says what it is made from besides the files it lists, and `known` the same once it is made. */
  *#made(id: string, mark: string, itemsOf: () => Item[], known = () => mark): Steps<void> {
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
    this.#db.run('insert or replace into sources values (?, ?, ?)', id, known(), made);
    this.#list(id, before?.listed ?? [], media.asked());
  }

  /** Remembers which files a record lists now. */
  #list(id: string, before: readonly string[], now: readonly string[]): void {
    const [old, own] = [new Set(before), new Set(now)];
    for (const place of old.difference(own))
      this.#db.run('delete from listed where record = ? and place = ?', id, place);
    for (const place of own.difference(old)) this.#db.run('insert into listed values (?, ?)', id, place);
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
  *take(shared: string): Steps<string[]> {
    const { tasks, assets, problems } = outline(this.#from.texts);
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
    const help = helpIn(this.#from.setup);
    for (const one of help)
      yield* this.#made(one.id, hashOf(shared), () => [helpItem(one, this.#from.setup.collections, this.#from)]);
    const others = new Set(help.map(({ id }) => id));
    for (const id of this.#before.keys())
      if (!tasks.has(id) && !assets.has(id) && !others.has(id)) {
        this.#keep.only(id, new Set());
        this.#db.run('delete from sources where record = ?', id);
        this.#db.run('delete from listed where record = ?', id);
      }
    return [...told(problems), ...this.#nested(assets)];
  }

  /** Folders that somebody moved into the one of another asset. Those of a deleted one are nobody's. */
  #nested(assets: ReadonlyMap<string, FoundAsset>): string[] {
    const isDeleted = (id: string) =>
      this.#db.one("select id from items where id = ? and kind = 'deleted'", id) !== undefined;
    return nested(assets)
      .filter(({ ids }) => !ids.some(isDeleted))
      .map(({ folder, around }) => {
        const place = around === '' ? 'the folder of the whole project' : around;
        return `${folder}: it is in ${place}, where another asset has its files, so move one of the two out`;
      });
  }

  /** What follows for other records. Gives every item that is another one now. */
  finish(): ReadonlySet<number> {
    if (this.#keep.changed.size > 0) this.#keep.workOut();
    return this.#keep.changed;
  }
}
