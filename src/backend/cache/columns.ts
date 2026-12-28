/**
 * What lists filter, group and sort by, kept in memory as one column for each property. SQLite has it from one start to the
 * next, but asking it for every list would take a hundred times as long.
 */
import { byCharacter } from '#backend/rules/lists.ts';
import { ColumnOfRecords } from './column-of-records.ts';
import { Column } from './column.ts';
import type { Database, Fact, Value } from './database.ts';
import { FewNumbers } from './few-numbers.ts';
import { type Kind, WORK } from './item.ts';
import { changedSince, versionOf } from './notes.ts';
import { NOTHING, Numbers } from './numbers.ts';

/** With more changes than this, loading everything again takes no longer. */
const MANY = 5000;

interface Known {
  readonly id: string;
  readonly kind: Kind;
  /** The text that puts it in order. */
  readonly order: string;
}

type Row = [item: number, id: string, kind: Kind, order: string, length: number, hasCover: number];

const ROW = "n, id, kind, sort, length(name), row->'$.cover' is not null";

const marks = (values: readonly unknown[]) => values.map(() => '?').join(', ');

export class Columns {
  readonly db: Database;
  #version: string;
  #known: (Known | undefined)[] = [];
  #items = new Map<string, number>();
  /** How long the name of each item is. */
  #lengths = new Numbers();
  readonly #covers = new Set<number>();
  /** By the kinds in them, with a space between. */
  #columns = new Map<string, Map<string, Column>>();
  #inOrder = new Map<string, readonly number[]>();
  /** The ID of the record that each event is about, once somebody asks for something that only the record says. */
  #about: Column | undefined;
  /** What the records say, by the property. Made again after each change. */
  readonly #ofRecords = new Map<string, Column>();

  /** The only items that anybody asks about, as JSON. */
  readonly #only: string | undefined;

  /** Without `only` it is about all items. With it, nobody brings in what changed, so it is only good for one version. */
  constructor(db: Database, only?: Iterable<number>) {
    this.db = db;
    this.#version = versionOf(db);
    this.#only = only && JSON.stringify([...only]);
    if (only) this.#lengths = new FewNumbers();
  }

  /** What `where` finds among the items that this is about. */
  #rows<Of extends Value[]>(what: string, where: string, values: readonly Value[], order = ''): Of[] {
    if (this.#only === undefined) return this.db.all<Of>(`${what} where ${where} ${order}`, ...values);
    const only = 'n in (select value from json_each(?))';
    return this.db.all<Of>(`${what} where ${where} and ${only} ${order}`, ...values, this.#only);
  }

  /** With a plus, SQLite goes to each of a few items, instead of through everything of a kind. */
  get #kind(): string {
    return this.#only === undefined ? 'kind' : '+kind';
  }

  /** Also of one that no list asked for, such as a user whose name is a heading. */
  id = (item: number): string =>
    this.#known[item]?.id ?? this.db.all<[string]>('select id from items where n = ?', item)[0]?.[0] ?? '';
  order = (item: number): string => this.#known[item]?.order ?? '';
  /** The item with an ID, also when no list asked for its kind yet. */
  item = (id: string): number | undefined =>
    this.#items.get(id) ?? this.db.all<[number]>('select n from items where id = ?', id)[0]?.[0];

  /** Which of some items has the longest name. */
  longestName = (items: Int32Array): number | undefined => this.#lengths.widest(items, (length) => length);

  /** Also of one that isn't in any list, such as a record that is only a heading. */
  hasCover = (item: number): boolean =>
    this.#known[item] ? this.#covers.has(item) : this.found("n = ? and row->'$.cover' is not null", item).has(item);

  #know([item, id, kind, order, length, hasCover]: Row): void {
    this.#known[item] = { id, kind, order };
    this.#lengths.set(item, length);
    this.#items.set(id, item);
    if (hasCover === 1) this.#covers.add(item);
  }

  /** All items of some kinds, in order of their names, or of when they happened. */
  inOrder(kinds: readonly Kind[]): readonly number[] {
    const key = kinds.join(' ');
    const known = this.#inOrder.get(key);
    if (known) return known;
    const rows = this.#rows<Row>(
      `select ${ROW} from items`,
      `${this.#kind} in (${marks(kinds)})`,
      kinds,
      'order by sort, id',
    );
    for (const row of rows) this.#know(row);
    const items = rows.map(([item]) => item);
    this.#inOrder.set(key, items);
    return items;
  }

  /** What the items of some kinds say for a property. */
  column(property: string, kinds: readonly Kind[]): Column {
    const key = kinds.join(' ');
    const own = this.#columns.get(key) ?? new Map<string, Column>();
    this.#columns.set(key, own);
    const known = own.get(property);
    if (known) return known;
    const column = this.#empty();
    const where = 'kind = ? and property = ?';
    for (const kind of kinds)
      for (const [item, value] of this.#rows<[number, Fact]>(
        'select n, value from facts',
        where,
        [kind, property],
        'order by n, place',
      ))
        column.add(item, value);
    own.set(property, column);
    return column;
  }

  /** What the tasks and assets say for a property that things happened to. */
  ofRecords(property: string): Column {
    const known = this.#ofRecords.get(property);
    if (known) return known;
    this.inOrder(WORK); // so each of them is known by its ID
    const about = (this.#about ??= this.#records());
    const items = about.values.map((id) => this.#items.get(String(id)));
    const column = new ColumnOfRecords(this.column(property, WORK), (item) => items[about.first(item) ?? NOTHING]);
    this.#ofRecords.set(property, column);
    return column;
  }

  #empty = (): Column => new Column(this.#only === undefined ? new Numbers() : new FewNumbers());

  #recordOf = (event: number): string =>
    this.db.all<[string]>('select record from items where n = ?', event)[0]?.[0] ?? '';

  #records(): Column {
    const about = this.#empty();
    for (const [item, id] of this.#rows<[number, string]>(
      'select n, record from items',
      `${this.#kind} = 'activity'`,
      [],
    ))
      about.add(item, id);
    return about;
  }

  /** What events say, each once. Many say the same. */
  said = (): string[] => this.db.all<[string]>("select distinct name from items where kind = 'activity'").flat();

  /** The items that a condition in SQL is true for. */
  found(condition: string, ...values: readonly Value[]): ReadonlySet<number> {
    return new Set(this.db.all<[number]>(`select n from items where ${condition}`, ...values).map(([item]) => item));
  }

  /** Brings in what changed since the last time, whoever took it in. Every list made before is old then. */
  refresh(): string {
    const now = versionOf(this.db);
    if (now === this.#version) return now;
    this.#ofRecords.clear();
    const changed = changedSince(this.db, this.#version);
    if (!changed || changed.length > MANY) this.#forget();
    else for (const item of changed) this.#again(item);
    if (changed && changed.length <= MANY) this.#putInOrder(new Set(changed));
    this.#version = now;
    return now;
  }

  #forget(): void {
    this.#known = [];
    this.#items = new Map();
    this.#lengths = new Numbers();
    this.#covers.clear();
    this.#columns = new Map();
    this.#inOrder = new Map();
    this.#about = undefined;
  }

  /** Reads one item again, or forgets one that is gone. */
  #again(item: number): void {
    const before = this.#known[item];
    if (before && this.#items.get(before.id) === item) this.#items.delete(before.id);
    this.#known[item] = undefined;
    this.#covers.delete(item);
    const [row] = this.db.all<Row>(`select ${ROW} from items where n = ?`, item);
    if (row) this.#know(row);
    this.#about?.forget(item);
    if (row?.[2] === 'activity') this.#about?.add(item, this.#recordOf(item));
    const facts = this.db.all<[string, Fact]>('select property, value from facts where n = ? order by place', item);
    for (const [kinds, columns] of this.#columns) {
      for (const column of columns.values()) column.forget(item);
      if (row && kinds.split(' ').includes(row[2]))
        for (const [property, value] of facts) columns.get(property)?.add(item, value);
    }
  }

  #putInOrder(changed: ReadonlySet<number>): void {
    const byOrder = (a: number, b: number) =>
      byCharacter(this.order(a), this.order(b)) || byCharacter(this.id(a), this.id(b));
    for (const [key, items] of this.#inOrder) {
      const kinds = key.split(' ');
      const own = [...changed].filter((item) => kinds.includes(this.#known[item]?.kind ?? '')).toSorted(byOrder);
      this.#inOrder.set(
        key,
        merged(
          items.filter((item) => !changed.has(item)),
          own,
          byOrder,
        ),
      );
    }
  }
}

/** Two lists in order as one, where the second is short. */
function merged(
  first: readonly number[],
  second: readonly number[],
  compare: (a: number, b: number) => number,
): readonly number[] {
  let from = 0;
  const pieces = second.map((item) => {
    let [low, high] = [from, first.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (compare(first[middle] ?? 0, item) < 0) low = middle + 1;
      else high = middle;
    }
    const before = first.slice(from, low);
    from = low;
    return [...before, item];
  });
  return [...pieces, first.slice(from)].flat();
}
