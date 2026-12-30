/** Saves items, and remembers which ones changed. */
import type { Calculation } from './calculation.ts';
import { hashOf } from '#backend/rules/hash.ts';
import { type Database, type Fact, type Steps, unpacked } from './database.ts';
import { FromOthers } from './from-others.ts';
import type { Facts, Item } from './item.ts';
import { portionsOf } from './portions.ts';
import { Relations } from './relations.ts';
import { type Worked, workedOut } from './worked-out.ts';

const NOTHING: Worked = { facts: {}, refused: [] };

export class Keep {
  readonly #db: Database;
  readonly #relations: Relations;
  readonly #fromOthers: FromOthers;
  readonly changed = new Set<number>();

  /** How values are calculated, each behind those it asks about. */
  constructor(db: Database, calculations: readonly Calculation[]) {
    this.#db = db;
    this.#relations = new Relations(db);
    this.#fromOthers = new FromOthers(db, calculations);
  }

  #facts(kind: string, item: number, facts: Facts): void {
    for (const [property, said] of Object.entries(facts))
      for (const [place, value] of [said].flat<(Fact | readonly Fact[])[]>().entries())
        this.#db.run('insert into facts values (?, ?, ?, ?, ?)', kind, property, item, place, value);
  }

  /** Puts one in, in the place of the one that had its ID. One that says the same as that stays as it is. */
  put(one: Item): void {
    const { id, kind, type, record, name, order, words, facts, row, own } = one;
    const mark = hashOf(JSON.stringify(one)).slice(0, 32);
    const [[known, before] = []] = this.#db.all<[number, string]>('select n, mark from items where id = ?', id);
    if (before === mark) return;
    if (known !== undefined) {
      if (own) this.#fromOthers.remember(known);
      this.#db.run('delete from facts where n = ?', known);
    }
    if (own) this.#relations.put(id, { ...own, id, type });
    const item = this.#db.one(
      `insert or replace into items values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) returning n`,
      known ?? null,
      id,
      kind,
      type ?? null,
      record,
      name,
      name.toLowerCase(),
      order,
      words.join('\n').toLowerCase(),
      JSON.stringify(row),
      own ? JSON.stringify(own) : null,
      JSON.stringify(NOTHING),
      mark,
    );
    this.#facts(kind, Number(item), facts);
    if (own) this.#fromOthers.isPut(Number(item));
    this.changed.add(Number(item));
  }

  /** Takes out all items of a record but these. */
  only(record: string, ids: ReadonlySet<string>): void {
    for (const [item, id] of this.#db.all<[number, string]>('select n, id from items where record = ?', record)) {
      if (ids.has(id)) continue;
      if (id === record) {
        this.#relations.put(id);
        this.#fromOthers.remember(item);
      }
      this.#db.run('delete from facts where n = ?', item);
      this.#db.run('delete from items where n = ?', item);
      this.changed.add(item);
    }
  }

  /** Whether there is anything to work out. */
  get isDone(): boolean {
    return this.changed.size === 0 && !this.#fromOthers.isAnew;
  }

  /** Works out again what only several records together can say, and saves it where it isn't what it was. */
  *workOut(): Steps<void> {
    for (const portion of portionsOf(yield* this.#relations.touched())) {
      const { records, wanted } = this.#relations.withAll(portion);
      yield;
      for (const [id, now] of workedOut(records, wanted, this.#relations.worksOf)) {
        this.#save(id, now);
        yield;
      }
    }
    for (const item of yield* this.#fromOthers.finish()) this.changed.add(item);
  }

  #save(id: string, now: Worked): void {
    const [row] = this.#db.all<[number, string, string]>('select n, kind, worked from items where id = ?', id);
    if (!row) return;
    const [item, kind, before] = row;
    const text = JSON.stringify(now);
    if (text === before) return;
    this.#fromOthers.remember(item);
    const { facts } = unpacked<Worked>(before);
    for (const property of Object.keys(facts))
      this.#db.run('delete from facts where kind = ? and property = ? and n = ?', kind, property, item);
    this.#facts(kind, item, now.facts);
    this.#db.run('update items set worked = ? where n = ?', text, item);
    this.changed.add(item);
  }
}
