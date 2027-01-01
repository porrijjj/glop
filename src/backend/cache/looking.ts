/** Reads in the cache what a calculation looks at: other records, or what a record holds itself. */
import { COUNTED } from '#backend/rules/calculated.ts';
import { heldSays, lookOf, type Says, type Value } from '#backend/rules/calculation.ts';
import { asksOf, type Calculation, nameIn } from './calculation.ts';
import { type Database, type Steps, unpacked } from './database.ts';
import { type InsideOut, insideOut } from './inside-out.ts';
import type { Own } from './item.ts';
import { addressesOf } from './link-names.ts';
import { HERE, LISTED, listed } from './naming.ts';

export interface Known {
  readonly id: string;
  /** None while its file can't be read, and none of a deleted one, which isn't there any more. */
  readonly type: string | null;
}
/** A record it looks at, with its status category there when that differs with what looks at it. */
type Seen = readonly [item: number, counts?: string | null];

const CATEGORY = 'status-category';

export type Looped = Partial<Pick<InsideOut, 'inLoop'>>;

export function pushed<Key, Of>(all: Map<Key, Of[]>, key: Key, one: Of): void {
  const own = all.get(key);
  if (own) own.push(one);
  else all.set(key, [one]);
}

export class Looking {
  readonly #db: Database;
  constructor(db: Database) {
    this.#db = db;
  }

  known(items: Iterable<number>): Map<number, Known> {
    const rows = this.#db.all<[number, string, string | null]>(
      `select n, id, iif(kind = 'deleted', null, type) from items where n in ${LISTED}`,
      listed(items),
    );
    return new Map(rows.map(([item, id, type]) => [item, { id, type }]));
  }

  insideOut = (all: readonly Calculation[], items: Iterable<number>): Steps<InsideOut> =>
    insideOut(this.#db, all, items);

  /** What some items say for a property. */
  valuesOf(property: string, items: Iterable<number>): Map<number, Value[]> {
    const all = new Map<number, Value[]>();
    const rows = this.#db.all<[number, Value]>(
      property === 'name'
        ? `select n, name from items where n in ${LISTED}`
        : `select n, value from facts where kind in ${HERE} and property = ? and n in ${LISTED}
            order by n, place`,
      ...(property === 'name' ? [] : [property]),
      listed(items),
    );
    for (const [item, value] of rows) pushed(all, item, value);
    return all;
  }

  /** The records that each of some items looks at. */
  #seenBy(one: Calculation, items: ReadonlyMap<number, Known>): Map<number, Seen[]> {
    const all = new Map<number, Seen[]>();
    if (one.from === 'itself') return all;
    const [look, name = ''] = [lookOf(one.from), nameIn(one)];
    if ('by' in look) {
      const itemOf = new Map(Array.from(items, ([item, { id }]) => [id, item]));
      const rows = this.#db.all<[string, number, string | null]>(
        `select named, n, counts from naming where property = ? and named in ${LISTED}`,
        name,
        listed(itemOf.keys()),
      );
      for (const [id, item, counts] of rows) pushed(all, itemOf.get(id) ?? -1, [item, counts]);
      return all;
    }
    const named = this.valuesOf(name, items.keys());
    const ids = new Set([...named.values()].flat().map(String));
    const itemOf = new Map(
      this.#db.all<[string, number]>(
        `select id, n from items where kind <> 'deleted' and id in ${LISTED}`,
        listed(ids),
      ),
    );
    for (const [item, own] of named)
      for (const id of own.map(String)) {
        const found = itemOf.get(id);
        if (found !== undefined && found !== item) pushed(all, item, [found]);
      }
    return all;
  }

  /**
   * What each of some items has to go by: what the records say that it looks at, or what it holds itself. None where it has no
   * such list, so there it says the value itself. In a loop nobody says what is only being worked out there.
   */
  saysFor(
    one: Calculation,
    items: ReadonlyMap<number, Known>,
    { inLoop }: Looped,
  ): (item: number) => Says[] | undefined {
    if (one.from === 'itself') return () => [];
    const look = lookOf(one.from);
    if ('in' in look) {
      const read = new Map(
        this.#db.all<[number, string]>(
          `select n, own from items where own is not null and n in ${LISTED}`,
          listed(items.keys()),
        ),
      );
      return (item) => {
        const { row } = unpacked<Own>(read.get(item) ?? '{"row":{}}');
        return row.detail?.[look.in]?.map((held) => heldSays(look.in, held, row.status?.category));
      };
    }
    const seen = this.#seenBy(one, items);
    const others = new Set([...seen.values()].flat().map(([item]) => item));
    // What they count as is known already where that differs with what looks at them
    const isCounted = 'by' in look && COUNTED.has(look.by);
    const asked = asksOf(one).filter((property) => !isCounted || property !== CATEGORY);
    const said = new Map(asked.map((property) => [property, this.valuesOf(property, others)]));
    // Of a link its address says everything
    const inPlace = new Map(
      one.isLink && 'values' in one.from ? [[one.from.values.property, addressesOf(one.from.values.property)]] : [],
    );
    return (item) =>
      (seen.get(item) ?? []).map(([other, counts]) => (property) => {
        if (property === one.property && inLoop?.(item, other) === true) return [];
        if (property === CATEGORY && typeof counts === 'string') return counts === '' ? [] : [counts];
        return said.get(inPlace.get(property) ?? property)?.get(other) ?? [];
      });
  }
}
