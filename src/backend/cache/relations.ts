/** Which records name which, so that a change to one only works out again those it can matter to. */
import { openFor } from '#backend/rules/calculated.ts';
import { BOTH_WAYS } from '#backend/rules/definitions.ts';
import { walk } from '#backend/rules/graph.ts';
import { type Database, type Steps, unpacked } from './database.ts';
import type { Own } from './item.ts';
import type { From, Holding, Told, Works } from './worked-out.ts';

type Row = [id: string, type: string | null, own: string];

const toldIn = ([id, type, own]: Row): Told => ({ id, type: type ?? undefined, ...unpacked<Own>(own) });

const namedBy = ({ names, uses = [] }: Own): Set<string> =>
  new Set([...Object.values(names).flatMap(({ all }) => all), ...uses]);

const heldBy = ({ refers = [] }: Own): Set<string> => new Set(refers.flatMap(({ all }) => all));

/** Those that show this one too, since what it says of them holds for both. */
const heldBothWays = ({ refers = [] }: Own): string[] =>
  refers.flatMap(({ property, all }) => (BOTH_WAYS.includes(property) ? all : []));

/** The records that say they have this one for a property. */
export const holding = (db: Database, id: string, property: string): string[] =>
  db.all<[string]>('select id from refers where named = ? and property = ? order by id', id, property).flat();

/** What a record is for each user who still has something to do there. Nobody knows that while its file can't be read. */
const openIn = ({ id, type, row, names }: Told) =>
  type === undefined ? [] : openFor({ id, type, ...row }, names['assignee']?.all ?? []);

/** How much of the open work of a user is named. How much there is, is a property. */
const FEW = 3;

export class Relations {
  readonly #db: Database;
  /** Those that changed, and all they named before. */
  readonly #touched = new Set<string>();
  /** Those that are new, gone, deleted, or called something else, which matters to all that name them. */
  readonly #others = new Set<string>();

  constructor(db: Database) {
    this.#db = db;
  }

  #told(id: string): Told | undefined {
    const [row] = this.#db.all<Row>('select id, type, own from items where id = ? and own is not null', id);
    return row && toldIn(row);
  }

  /** Has to be told before the record is saved or taken out, which it is without `now`. */
  put(id: string, now?: Told): void {
    const before = this.#told(id);
    this.#touched.add(id);
    const isSame = before?.name === now?.name && before?.type === now?.type && before?.isDeleted === now?.isDeleted;
    if (!isSame) this.#others.add(id);
    for (const one of [before, now]) for (const named of one ? heldBothWays(one) : []) this.#touched.add(named);
    for (const named of before ? namedBy(before) : []) this.#touched.add(named);
    this.#db.run('delete from names where id = ?', id);
    for (const named of now ? namedBy(now) : []) this.#db.run('insert into names values (?, ?)', id, named);
    for (const [user] of before ? openIn(before) : [])
      this.#db.run('delete from works where user = ? and at = ? and id = ?', user, before?.row.at ?? '', id);
    for (const [user, category] of now ? openIn(now) : [])
      this.#db.run('insert or ignore into works values (?, ?, ?, ?)', user, now?.row.at ?? '', id, category ?? null);
    this.#db.run('delete from refers where id = ?', id);
    for (const { property, all } of now?.refers ?? [])
      for (const held of new Set(all)) this.#db.run('insert into refers values (?, ?, ?)', id, held, property);
  }

  /** All that name this one. */
  #naming = (id: string): string[] => this.#db.all<[string]>('select id from names where named = ?', id).flat();
  #namedIn = (id: string): string[] => this.#db.all<[string]>('select named from names where id = ?', id).flat();

  /** All that hold this one for a property. */
  #holding = (id: string): string[] =>
    this.#db.all<[string]>('select distinct id from refers where named = ?', id).flat();

  /** What a user has to do. */
  worksOf = (user: string): Works => ({
    newest: this.#db.all<[string]>('select id from works where user = ? limit ?', user, FEW).flat(),
    isWorking: this.#db.one("select 1 from works where user = ? and category = 'in-progress'", user) !== undefined,
  });

  /** Whether something was wrong with what it names, such as a loop. */
  #wasRefused = (id: string): boolean =>
    this.#db.one("select 1 from items where id = ? and worked ->> '$.refused[0]' is not null", id) !== undefined;

  /**
   * All that something can be different for: what changed, what that names or named, and whatever names something that is
   * another one now.
   */
  *touched(): Steps<ReadonlySet<string>> {
    const all = new Set(this.#touched);
    for (const id of this.#others) {
      for (const other of [...this.#naming(id), ...this.#holding(id)]) all.add(other);
      yield;
    }
    const found = [...all];
    for (const id of found) {
      for (const named of this.#namedIn(id)) all.add(named);
      yield;
    }
    return all;
  }

  /**
   * What some of them are worked out from. Of a loop, `wanted` is every record. `records` also has all that they name, and all
   * that one of them holds for a property. A project can have more than fits in the memory together.
   */
  withAll(some: Iterable<string>): From {
    const wanted = new Set(some);
    const records = this.#above(wanted);
    const { loops } = walk(new Map(Array.from(records, ([id, told]) => [id, [...namedBy(told)]])));
    for (const id of loops.flat()) wanted.add(id);
    for (const id of records.keys()) if (!wanted.has(id) && this.#wasRefused(id)) wanted.add(id);
    const holds = new Map(Array.from(wanted, (id) => [id, this.#addHeld(records, id)]));
    return { records, wanted, holds };
  }

  /** Adds what a record holds for its properties, of which only the type, the name and whether it is there count. Gives who holds it. */
  #addHeld(records: Map<string, Told>, id: string): Holding {
    const own = records.get(id);
    for (const held of own ? heldBy(own) : []) {
      const told = records.has(held) ? undefined : this.#told(held);
      if (told) records.set(held, { ...told, names: {} });
    }
    return Object.fromEntries(BOTH_WAYS.map((property) => [property, holding(this.#db, id, property)]));
  }

  /** These with all that they name, one after another up to the last. A loop is always whole in there. */
  #above(ids: Iterable<string>): Map<string, Told> {
    const records = new Map<string, Told>();
    const open = new Set(ids);
    // A set also goes through what is added on the way
    for (const id of open) {
      const told = this.#told(id);
      if (!told) continue;
      records.set(id, told);
      for (const named of namedBy(told)) open.add(named);
    }
    return records;
  }
}
