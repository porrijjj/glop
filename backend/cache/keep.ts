/** Saves items, and remembers which ones changed. */
import { type Database, type Fact, unpacked } from './database.ts';
import type { Facts, Item } from './item.ts';
import { Relations } from './relations.ts';
import { type Worked, workedOut } from './worked-out.ts';

const NOTHING: Worked = { facts: {}, refused: [] };

export class Keep {
  readonly #db: Database;
  readonly #relations: Relations;
  readonly changed = new Set<number>();

  constructor(db: Database) {
    this.#db = db;
    this.#relations = new Relations(db);
  }

  #facts(kind: string, item: number, facts: Facts): void {
    for (const [property, said] of Object.entries(facts))
      for (const [place, value] of [said].flat<(Fact | readonly Fact[])[]>().entries())
        this.#db.run('insert into facts values (?, ?, ?, ?, ?)', kind, property, item, place, value);
  }

  /** Puts one in, in the place of the one that had its ID. */
  put({ id, kind, area, type, record, name, order, words, facts, row, own }: Item): void {
    const known = this.#db.one('select n from items where id = ?', id);
    if (known !== undefined) this.#db.run('delete from facts where n = ?', known);
    if (own) this.#relations.put(id, { ...own, id, type });
    const item = this.#db.one(
      `insert or replace into items values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) returning n`,
      known ?? null,
      id,
      kind,
      area,
      type ?? null,
      record,
      name,
      name.toLowerCase(),
      order,
      words.join('\n').toLowerCase(),
      JSON.stringify(row),
      own ? JSON.stringify(own) : null,
      JSON.stringify(NOTHING),
    );
    this.#facts(kind, Number(item), facts);
    this.changed.add(Number(item));
  }

  /** Takes out all items of a record but these. */
  only(record: string, ids: ReadonlySet<string>): void {
    for (const [item, id] of this.#db.all<[number, string]>('select n, id from items where record = ?', record)) {
      if (ids.has(id)) continue;
      if (id === record) this.#relations.put(id);
      this.#db.run('delete from facts where n = ?', item);
      this.#db.run('delete from items where n = ?', item);
      this.changed.add(item);
    }
  }

  /** Works out again what only several records together can say, and saves it where it isn't what it was. */
  workOut(): void {
    const { records, wanted } = this.#relations.touched();
    const worked = workedOut(records, wanted);
    for (const [id, now] of worked) {
      const [row] = this.#db.all<[number, string, string]>('select n, kind, worked from items where id = ?', id);
      if (!row) continue;
      const [item, kind, before] = row;
      const text = JSON.stringify(now);
      if (text === before) continue;
      const { facts } = unpacked<Worked>(before);
      for (const property of Object.keys(facts))
        this.#db.run('delete from facts where kind = ? and property = ? and n = ?', kind, property, item);
      this.#facts(kind, item, now.facts);
      this.#db.run('update items set worked = ? where n = ?', text, item);
      this.changed.add(item);
    }
  }
}
