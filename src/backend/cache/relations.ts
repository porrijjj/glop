/** Which records name which, so that a change to one only works out again those it can matter to. */
import { walk } from '#backend/rules/graph.ts';
import { type Database, unpacked } from './database.ts';
import type { Own } from './item.ts';
import type { Told } from './worked-out.ts';

type Row = [id: string, type: string | null, own: string];

const toldIn = ([id, type, own]: Row): Told => ({ id, type: type ?? undefined, ...unpacked<Own>(own) });

const namedBy = ({ names, origin }: Own): Set<string> => new Set([...Object.values(names).flat(), origin ?? []].flat());

const heldBy = ({ refers = [] }: Own): Set<string> => new Set(refers.flatMap(({ all }) => all));

/** Without the names that nobody asks about. */
const naming = (told: Told, wanted: ReadonlySet<string>): Told => ({
  ...told,
  names: Object.fromEntries(
    Object.entries(told.names).map(([field, names]) => [field, [names].flat().filter((id) => wanted.has(id))]),
  ),
});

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
    for (const named of before ? namedBy(before) : []) this.#touched.add(named);
    this.#db.run('delete from names where id = ?', id);
    for (const named of now ? namedBy(now) : []) this.#db.run('insert into names values (?, ?)', id, named);
    this.#db.run('delete from refers where id = ?', id);
    for (const held of now ? heldBy(now) : []) this.#db.run('insert into refers values (?, ?)', id, held);
  }

  /** All that name this one. */
  #naming = (id: string): Row[] =>
    this.#db.all<Row>('select id, type, own from names join items using (id) where named = ?', id);

  /** All that hold this one for a property. */
  #holding = (id: string): string[] =>
    this.#db.all<[string]>('select id from refers where named = ?', id).map(([own]) => own);

  /** Whether something was wrong with what it names, such as a loop. */
  #wasRefused = (id: string): boolean =>
    this.#db.one("select 1 from items where id = ? and worked ->> '$.refused[0]' is not null", id) !== undefined;

  /**
   * `wanted` are all that something can be different for: what changed, what that names or named, and whatever names
   * something that is another one now. Of a loop it is every record. `records` also has all that name a user among them, who may
   * have something to do there, and all that one of them holds for a property.
   */
  touched(): { readonly records: ReadonlyMap<string, Told>; readonly wanted: ReadonlySet<string> } {
    const wanted = new Set(this.#touched);
    for (const id of this.#others) {
      for (const [other] of this.#naming(id)) wanted.add(other);
      for (const other of this.#holding(id)) wanted.add(other);
    }
    const named = Array.from(wanted, (id) => this.#db.all<[string]>('select named from names where id = ?', id));
    for (const [id] of named.flat()) wanted.add(id);
    const records = this.#above(wanted);
    const { loops } = walk(new Map(Array.from(records, ([id, told]) => [id, [...namedBy(told)]])));
    for (const id of loops.flat()) wanted.add(id);
    for (const id of records.keys()) if (!wanted.has(id) && this.#wasRefused(id)) wanted.add(id);
    const users = [...records].filter(([, { type }]) => type === 'user');
    for (const [id] of users)
      for (const row of this.#naming(id)) if (!records.has(row[0])) records.set(row[0], naming(toldIn(row), wanted));
    for (const id of wanted) this.#addHeld(records, id);
    return { records, wanted };
  }

  /** Adds what a record holds for its properties, of which only the type, the name and whether it is there count. */
  #addHeld(records: Map<string, Told>, id: string): void {
    const own = records.get(id);
    for (const held of own ? heldBy(own) : []) {
      const told = records.has(held) ? undefined : this.#told(held);
      if (told) records.set(held, naming(told, new Set()));
    }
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
