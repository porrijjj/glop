/**
 * The items an answer shows, as long as nothing changes. Reading many at once takes hardly longer than reading one, so
 * whoever needs several asks for all of them first.
 */
import type { Database, Fact } from './database.ts';
import type { Found } from '#backend/rules/disk.ts';
import { inSql, type Kind, WORK } from './item.ts';
import { othersKept } from './others.ts';
import { fileAt, RECORD_COLUMNS, recordFrom, type RecordRow, type StoredRecord } from './stored.ts';

/** More than any answer needs. */
const MOST = 20_000;

type Facts = ReadonlyMap<string, readonly Fact[]>;

export class Items {
  readonly #db: Database;
  readonly #records = new Map<number, StoredRecord>();
  readonly #facts = new Map<number, Map<string, Fact[]>>();
  readonly #numbers = new Map<string, number | undefined>();

  constructor(db: Database) {
    this.#db = db;
    this.others = othersKept(db, this.look);
  }

  fetch(items: Iterable<number>): void {
    if (this.#records.size > MOST) for (const known of [this.#records, this.#facts]) known.clear();
    const wanted = JSON.stringify([...new Set(items)].filter((item) => !this.#records.has(item)));
    if (wanted === '[]') return;
    const rows = this.#db.all<[number, ...RecordRow]>(
      `select n, ${RECORD_COLUMNS} from items where n in (select value from json_each(?))`,
      wanted,
    );
    for (const [item, ...row] of rows) {
      this.#records.set(item, recordFrom(row));
      this.#facts.set(item, new Map());
    }
    const facts = this.#db.all<[number, string, Fact]>(
      'select n, property, value from facts where n in (select value from json_each(?)) order by n, property, place',
      wanted,
    );
    for (const [item, property, value] of facts) {
      const all = this.#facts.get(item);
      const own = all?.get(property);
      if (own) own.push(value);
      else all?.set(property, [value]);
    }
  }

  /** What is in a file that one of them lists. None when it isn't there. */
  look = (place: string): Found | undefined => fileAt(this.#db, place)?.found;

  /** Every other record that one goes by. */
  readonly others: ReturnType<typeof othersKept>;

  /** One that a list has, by its number. */
  record(item: number): StoredRecord {
    this.fetch([item]);
    const found = this.#records.get(item);
    if (!found) throw new Error('a list has an item that is gone');
    return found;
  }

  /** Every value of an item, by its property. */
  facts(item: number): Facts {
    this.fetch([item]);
    return this.#facts.get(item) ?? new Map<string, Fact[]>();
  }

  /** The numbers of records, for those that are there. */
  numbers(ids: Iterable<string>): ReadonlyMap<string, number> {
    const all = [...new Set(ids)];
    if (this.#numbers.size > MOST) this.#numbers.clear();
    const wanted = all.filter((id) => !this.#numbers.has(id));
    for (const id of wanted) this.#numbers.set(id, undefined);
    const rows = this.#db.all<[string, number]>(
      "select id, n from items where id in (select value from json_each(?)) and kind not in ('activity', 'deleted')",
      JSON.stringify(wanted),
    );
    for (const [id, item] of rows) this.#numbers.set(id, item);
    return new Map(
      all.flatMap((id): [string, number][] => {
        const item = this.#numbers.get(id);
        return item === undefined ? [] : [[id, item]];
      }),
    );
  }

  /** Whether everybody that some items name for a property is a user. */
  areUsers(property: string, kinds: readonly Kind[]): boolean {
    const other = this.#db.one(
      `select 1 from facts where kind in (select value from json_each(?)) and property = ?
        and value not in (select id from items where kind = 'team') limit 1`,
      JSON.stringify(kinds),
      property,
    );
    return other === undefined;
  }

  /** The work that a user is assigned to, by their numbers. For a record with stages that is only what is left to do. */
  assignedTo(user: string): number[] {
    const rows = this.#db.all<[number]>(
      `select n from facts where kind in ${inSql(WORK)} and property = 'assignee' and value = ? order by n`,
      user,
    );
    return rows.map(([item]) => item);
  }

  /** The name of work with this ID that somebody deleted. Nothing else ever gets its ID. */
  deleted(id: string): string | undefined {
    return this.#db.all<[string]>("select name from items where id = ? and kind = 'deleted'", id)[0]?.[0];
  }

  /** A record by its ID, if there is one. */
  named(id: string): StoredRecord | undefined {
    const item = this.numbers([id]).get(id);
    return item === undefined ? undefined : this.record(item);
  }
}
