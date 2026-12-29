/** Whom each record names in the properties along which something is calculated, as the cache keeps it. */
import { categoryUnder, IN_PARTS, WAYS } from '#backend/rules/calculated.ts';
import { type Database, unpacked } from './database.ts';
import { inSql, type Own, WORK } from './item.ts';

export const listed = (all: Iterable<number | string>) => JSON.stringify([...all]);
export const LISTED = '(select value from json_each(?))';
/** Items of a type, or of all that extensions bring. Those are of a kind that is called like it. */
export const OF_TYPE = '? in (items.type, items.kind)';
/** Those that name others and that something can look at. A deleted record isn't there any more. */
export const HERE = inSql([...WORK, 'team']);

export class Naming {
  readonly #db: Database;
  constructor(db: Database) {
    this.#db = db;
  }

  /** Says in the cache whom these items name, or all of them. */
  name(properties: Iterable<string>, items?: Iterable<number>): void {
    const [own, some] = [listed(properties), items && listed(items)];
    this.#db.run(
      `insert or ignore into naming
        select property, value, facts.n,
          iif(property in ${LISTED}, coalesce(own ->> '$.row.status.category', ''), null) from facts join items using (n)
        where facts.kind in ${HERE} and property in ${LISTED} and type is not null and value <> id
        ${some === undefined ? '' : `and facts.n in ${LISTED}`}`,
      listed(WAYS),
      own,
      ...(some === undefined ? [] : [some]),
    );
    this.#count(own, some);
  }

  /** An asset has another status category for each user it names, since only some of its steps are about them. */
  #count(properties: string, some: string | undefined): void {
    for (const { way, type } of IN_PARTS) {
      const rows = this.#db.all<[number, string, string]>(
        `select n, named, own from naming join items using (n)
          where property = ? and property in ${LISTED} and ${OF_TYPE} ${some === undefined ? '' : `and n in ${LISTED}`}`,
        way,
        properties,
        type,
        ...(some === undefined ? [] : [some]),
      );
      for (const [item, named, own] of rows)
        this.#db.run(
          'update naming set counts = ? where property = ? and named = ? and n = ?',
          categoryUnder(way, { type, ...unpacked<Own>(own).row }, named) ?? '',
          way,
          named,
          item,
        );
    }
  }

  /** Whom an item names in a property, with what it counts as there. */
  namedBy = (item: number): [property: string, named: string, counts: string | null][] =>
    this.#db.all('select property, named, counts from naming where n = ? order by property, named', item);

  /** Whom each of these items names, by the property. */
  allNamedBy(items: Iterable<number>): ReadonlyMap<number, Map<string, Set<string>>> {
    const all = new Map<number, Map<string, Set<string>>>();
    const rows = this.#db.all<[number, string, string]>(
      `select n, property, named from naming where n in ${LISTED}`,
      listed(items),
    );
    for (const [item, property, named] of rows) {
      const own = all.get(item) ?? new Map<string, Set<string>>();
      all.set(item, own.set(property, (own.get(property) ?? new Set()).add(named)));
    }
    return all;
  }

  takeOut(item: number, property: string): void {
    this.#db.run('delete from naming where n = ? and property = ?', item, property);
  }
  /** Names again for a property whom each item names, and nobody whom one only named before. */
  again(property: string): void {
    this.#db.run('delete from naming where property = ?', property);
    this.name([property]);
  }
  takeOutAll(): void {
    this.#db.run('delete from naming');
  }
}
