/** Whom each record names in the properties along which something is calculated, as the cache keeps it. */
import { categoryUnder, COUNTED, IN_PARTS } from '#backend/rules/calculated.ts';
import type { Calculation } from './calculation.ts';
import { type Database, type Steps, unpacked } from './database.ts';
import { inSql, type Own, WORK } from './item.ts';
import { portionsOf } from './portions.ts';

export const listed = (all: Iterable<number | string>) => JSON.stringify([...all]);
export const LISTED = '(select value from json_each(?))';
/** Items of a type, or of all that extensions bring. Those are of a kind that is called like it. */
const OF_TYPE = '? in (items.type, items.kind)';
/** The same for those that get a value in one way, with what that asks for. */
export const OF_HOW = `${OF_TYPE} and items.type not in ${LISTED}`;
export const ofHow = ({ type, besides = [] }: Pick<Calculation, 'type' | 'besides'>): [string, string] => [
  type,
  listed(besides),
];
/** Those that name others and that something can look at. A deleted record isn't there any more. */
export const HERE = inSql([...WORK, 'team', 'guides']);

export class Naming {
  readonly #db: Database;
  constructor(db: Database) {
    this.#db = db;
  }

  /** All that get a value in one way. */
  allOf(one: Parameters<typeof ofHow>[0]): Set<number> {
    const found = this.#db.all<[number]>(`select n from items where ${OF_HOW} and kind <> 'deleted'`, ...ofHow(one));
    return new Set(found.flat());
  }

  /** Says in the cache whom every item names. */
  *nameAll(properties: Iterable<string>): Steps<void> {
    const own = [...properties];
    const items = this.#db.all<[number]>(`select n from items where kind in ${HERE}`).flat();
    for (const portion of portionsOf(items)) {
      this.name(own, portion);
      yield;
    }
  }

  /** The same for these. */
  name(properties: Iterable<string>, items: Iterable<number>): void {
    const [own, some] = [listed(properties), listed(items)];
    this.#db.run(
      `insert or ignore into naming
        select property, value, facts.n,
          iif(property in ${LISTED}, coalesce(own ->> '$.row.status.category', ''), null) from facts join items using (n)
        where facts.kind in ${HERE} and property in ${LISTED} and type is not null and value <> id
          and facts.n in ${LISTED}`,
      listed(COUNTED),
      own,
      some,
    );
    this.#count(own, some);
  }

  /** A record with stages has another status category for each user it names, since only some of its steps are about them. */
  #count(properties: string, some: string): void {
    for (const { way, type } of IN_PARTS) {
      const rows = this.#db.all<[number, string, string]>(
        `select n, named, own from naming join items using (n)
          where property = ? and property in ${LISTED} and ${OF_TYPE} and n in ${LISTED}`,
        way,
        properties,
        type,
        some,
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
  *again(property: string): Steps<void> {
    this.#db.run('delete from naming where property = ?', property);
    yield* this.nameAll([property]);
  }
  takeOutAll(): void {
    this.#db.run('delete from naming');
  }
}
