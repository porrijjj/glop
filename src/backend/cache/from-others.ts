/**
 * Works out what records say because of others: how many there are, how much of them is done, or what they say. It goes
 * through the properties one after another, each behind those it asks about. After a change it only looks again at the
 * records that something can be different for, and goes no further where a value stays the same. Those are all that something
 * changed says something about: whoever it names, and whoever it named at any time since the last change, also when it only
 * names them because of others.
 */
import { lookOf, type Value, valuesOf } from '#backend/rules/calculation.ts';
import { hasType } from '#backend/rules/definitions.ts';
import { asksOf, type Calculation, goesOn, nameIn } from './calculation.ts';
import { type Database, unpacked } from './database.ts';
import { addressesOf, nameOfLink } from './link-names.ts';
import { type Known, Looking, pushed, type Looped } from './looking.ts';
import { HERE, LISTED, listed, Naming, OF_TYPE } from './naming.ts';
import { note, setNote } from './notes.ts';
import { sortKey } from './order.ts';
import { portionsOf } from './portions.ts';

/** What is different about an item now. */
interface Change {
  /** What it was and what it is, unless it is new or gone. */
  readonly known: readonly Known[];
  /** Whether it is new, gone or of another type, which matters to all that look at it, whatever they ask. */
  readonly isOther: boolean;
  readonly properties: Set<string>;
  /** All records that it names, and all that it named at any time before, by the property. */
  readonly named: Map<string, Set<string>>;
}
type How = Looped & { readonly isAnew: boolean };
type Said = ReadonlyMap<string, string>;
const compare = (a: Value, b: Value) => (a === b ? 0 : a < b ? -1 : 1);
const isSame = (one: readonly Value[], other: readonly Value[]) =>
  one.length === other.length && one.every((value, at) => value === other[at]);

/** Whether its values come from several records, which have no order of their own. */
const isGathered = ({ from }: Calculation) => from !== 'itself' && 'values' in from && 'by' in from.values;

export class FromOthers {
  readonly #db: Database;
  readonly #looking: Looking;
  readonly #naming: Naming;
  readonly #all: readonly Calculation[];
  /** The properties along which something looks for records. */
  readonly #names: ReadonlySet<string>;
  /** Items that somebody changed, each with what it was and said before. */
  readonly #before = new Map<number, { readonly was: Known | undefined; readonly said: Said }>();
  /** Those that were put in, so nothing that is calculated is left of them. */
  readonly #fresh = new Set<number>();
  readonly #changes = new Map<number, Change>();
  /** The items that say something else now. */
  readonly #changed = new Set<number>();

  /** In an order in which each stands behind all that it asks about. */
  constructor(db: Database, all: readonly Calculation[]) {
    this.#db = db;
    this.#looking = new Looking(db);
    this.#naming = new Naming(db);
    this.#all = all;
    this.#names = new Set(all.flatMap((one) => nameIn(one) ?? []));
  }

  /** Has to be told before anything about an item changes. */
  remember(item: number): void {
    if (!this.#before.has(item))
      this.#before.set(item, { was: this.#looking.known([item]).get(item), said: this.#saidBy(item) });
  }

  /** Has to be told of each item that was put in. */
  isPut(item: number): void {
    this.#fresh.add(item);
    if (!this.#before.has(item)) this.#before.set(item, { was: undefined, said: new Map() });
  }

  /** Whether they were calculated another way the last time. */
  get isAnew(): boolean {
    return note(this.#db, 'calculated') !== JSON.stringify(this.#all);
  }

  /** Gives the items that say something else now. */
  finish(): ReadonlySet<number> {
    const { isAnew } = this;
    if (isAnew) {
      this.#takeOutOld();
      this.#naming.takeOutAll();
      this.#naming.name(this.#names);
    } else this.#compare();
    for (const all of Map.groupBy(this.#all, (one) => (goesOn(one) ? one.property : one)).values()) {
      const items = new Set(all.flatMap((one) => [...(isAnew ? this.#allOf(one.type) : this.#touchedIn(one))]));
      if (all.some(goesOn)) this.#goOn(all, items, { isAnew });
      else for (const one of all) this.#workOut(one, items, { isAnew });
    }
    if (isAnew) setNote(this.#db, 'calculated', JSON.stringify(this.#all));
    return this.#changed;
  }

  #saidBy(item: number): Said {
    const all = new Map<string, Value[]>();
    const rows = this.#db.all<[string, Value]>(
      "select property, value from facts where n = ? union all select 'name', name from items where n = ?",
      item,
      item,
    );
    for (const [property, value] of rows) pushed(all, property, value);
    return new Map(Array.from(all, ([property, values]) => [property, JSON.stringify(values)]));
  }

  #allOf = (type: string): Set<number> =>
    new Set(this.#db.all<[number]>(`select n from items where ${OF_TYPE} and kind <> 'deleted'`, type).map(([n]) => n));

  /** What nothing calculates any more. What was put in since says it itself now. */
  #takeOutOld(): void {
    const before = unpacked<Calculation[]>(note(this.#db, 'calculated') ?? '[]');
    for (const { property, type, isLink } of before) {
      if (this.#all.some((one) => one.property === property && one.type === type && one.isLink === isLink)) continue;
      const items = this.#allOf(type).difference(this.#fresh);
      for (const own of [property, addressesOf(property)])
        for (const item of this.#looking.valuesOf(own, items).keys()) {
          this.#db.run('delete from facts where n = ? and property = ?', item, own);
          this.#changed.add(item);
        }
    }
  }

  /** Those that only change because of others still name the same ones so far. */
  #note(items: Iterable<number>): void {
    const fresh = [...items].filter((item) => !this.#changes.has(item));
    if (fresh.length === 0) return;
    const named = this.#naming.allNamedBy(fresh);
    for (const [item, known] of this.#looking.known(fresh))
      this.#changes.set(item, {
        known: [known],
        isOther: false,
        properties: new Set(),
        named: named.get(item) ?? new Map<string, Set<string>>(),
      });
  }

  /** Names again whom an item names, and notes where that is different. */
  #nameAgain(item: number, change: Change, properties: Iterable<string>): void {
    const before = this.#naming.namedBy(item);
    const own = new Set(properties);
    for (const property of own) this.#naming.takeOut(item, property);
    this.#naming.name(own, [item]);
    const now = this.#naming.namedBy(item);
    for (const property of own) {
      const [old, fresh] = [before, now].map((all) => all.filter(([one]) => one === property));
      if (JSON.stringify(old) !== JSON.stringify(fresh)) change.properties.add(property);
      const named = change.named.get(property) ?? new Set();
      for (const [, one] of [old ?? [], fresh ?? []].flat()) named.add(one);
      change.named.set(property, named);
    }
  }

  /** What is different about each item that somebody changed. */
  #compare(): void {
    for (const [item, { was, said }] of this.#before) {
      const now = this.#looking.known([item]).get(item);
      const saysNow = this.#saidBy(item);
      const isOther = was?.id !== now?.id || was?.type !== now?.type;
      const all = new Set([...said.keys(), ...saysNow.keys()]);
      const change: Change = {
        known: [was ?? [], now ?? []].flat(),
        isOther,
        properties: new Set([...all].filter((one) => isOther || said.get(one) !== saysNow.get(one))),
        named: new Map(),
      };
      this.#changes.set(item, change);
      this.#nameAgain(item, change, this.#names);
    }
  }

  /** The records whose value can be another one now. */
  #touchedIn(one: Calculation): Set<number> {
    // What it was before doesn't count: another type can have the same property saved
    const isOne = (known: readonly Known[]) =>
      known.slice(-1).some(({ type }) => type !== null && hasType([one.type], type));
    const own = [...this.#fresh].filter((item) => isOne(this.#changes.get(item)?.known ?? []));
    if (one.from === 'itself') return new Set(own);
    const [look, name = ''] = [lookOf(one.from), nameIn(one)];
    const asks = asksOf(one);
    const ids = new Set<string>();
    const touched = new Set(own);
    for (const [item, { known, isOther, properties, named }] of this.#changes) {
      const isAsked =
        isOther ||
        (known.some(({ type }) => type !== null && hasType(one.types, type)) &&
          asks.some((ask) => properties.has(ask)));
      if ('by' in look && (isAsked || properties.has(name))) for (const id of named.get(name) ?? []) ids.add(id);
      if ('through' in look && isAsked) for (const { id } of known) ids.add(id);
      if ('through' in look && properties.has(name) && isOne(known)) touched.add(item);
    }
    const found =
      'by' in look
        ? this.#db.all<[number]>(`select n from items where ${OF_TYPE} and id in ${LISTED}`, one.type, listed(ids))
        : this.#db.all<[number]>(
            `select n from naming join items using (n) where ${OF_TYPE} and property = ? and named in ${LISTED}`,
            one.type,
            name,
            listed(ids),
          );
    for (const [item] of found) touched.add(item);
    for (const item of this.#sortedBy(one)) touched.add(item);
    return touched;
  }

  /** Those with a record among their values that is called something else now, and so has another place there. */
  #sortedBy(one: Calculation): number[] {
    if (!isGathered(one) || one.isLink) return [];
    const called = [...this.#changes.values()].filter(({ properties }) => properties.has('name'));
    if (called.length === 0) return [];
    return this.#db
      .all<[number]>(
        `select distinct n from facts join items using (n)
          where facts.kind in ${HERE} and property = ? and ${OF_TYPE} and value in ${LISTED}`,
        one.property,
        one.type,
        listed(called.flatMap(({ known }) => known.map(({ id }) => id))),
      )
      .flat();
  }

  /** Several values from several records have an order of their own: that of the list, or of their names, or by size. */
  #inOrder({ choices }: Calculation, values: readonly Value[]): readonly Value[] {
    if (values.length < 2) return values;
    const placeOf = new Map(choices?.map((choice, place) => [choice, String(place).padStart(6, '0')]));
    const names = new Map(
      this.#db.all<[string, string]>(`select id, sort from items where id in ${LISTED}`, listed(values)),
    );
    const keys = new Map(
      values.map((value) => {
        const text = String(value);
        return [value, typeof value === 'number' ? value : (placeOf.get(text) ?? names.get(text) ?? sortKey(text))];
      }),
    );
    return values.toSorted((a, b) => compare(keys.get(a) ?? '', keys.get(b) ?? '') || compare(a, b));
  }

  /** The same share for all types of records, first of what is inside and then of what holds it, as long as something changes. */
  #goOn(all: readonly Calculation[], items: ReadonlySet<number>, how: How): void {
    const { layers, holdersOf, inLoop } = this.#looking.insideOut(all, items);
    const names = all.flatMap((one) => nameIn(one) ?? []);
    // Whatever names another one can open or close a loop, which matters to all that are in it
    const isMoved = [...this.#changes.values()].some(
      ({ isOther, properties }) => isOther || names.some((name) => properties.has(name)),
    );
    const due = new Set(isMoved ? layers.flat() : items);
    for (const layer of layers) {
      const known = [...this.#looking.known(layer.filter((item) => due.has(item)))];
      for (const one of all) {
        const own = known.flatMap(([item, { type }]) => (type !== null && hasType([one.type], type) ? item : []));
        for (const item of this.#workOut(one, new Set(own), { ...how, inLoop }))
          for (const holder of holdersOf(item)) due.add(holder);
      }
    }
  }

  /** The value of each of these items, and what that is another one for. Gives those that have another one now. */
  #workOut(one: Calculation, items: ReadonlySet<number>, how: How): readonly number[] {
    const changed = [...portionsOf(items)].flatMap((portion) => this.#workOutSome(one, portion, how));
    if (how.isAnew && this.#names.has(one.property) && changed.length > 0) this.#naming.again(one.property);
    return changed;
  }

  #workOutSome(one: Calculation, items: readonly number[], { isAnew, ...how }: How): readonly number[] {
    const { from, property, isLink } = one;
    const known = this.#looking.known(items);
    const saysFor = this.#looking.saysFor(one, known, how);
    const saved = isLink ? addressesOf(property) : property;
    const before = this.#looking.valuesOf(saved, items);
    const changed: number[] = [];
    for (const [item, { id }] of known) {
      const says = saysFor(item);
      if (!says) continue;
      const all = from === 'itself' ? [id] : valuesOf(from, says);
      const now = isGathered(one) ? this.#inOrder(one, all) : all;
      const old = before.get(item) ?? [];
      if (isSame(now, old)) continue;
      changed.push(item);
      this.#save(item, saved, now, old.length > 0);
      if (isLink) this.#save(item, property, now.map(String).map(nameOfLink), old.length > 0);
    }
    for (const item of changed) this.#changed.add(item);
    if (isAnew) return changed;
    this.#note(changed);
    for (const item of changed) {
      const change = this.#changes.get(item);
      change?.properties.add(property).add(saved);
      if (change && this.#names.has(property)) this.#nameAgain(item, change, [property]);
    }
    return changed;
  }

  #save(item: number, property: string, values: readonly Value[], isThere: boolean): void {
    if (isThere) this.#db.run('delete from facts where n = ? and property = ?', item, property);
    for (const [place, value] of values.entries())
      this.#db.run('insert into facts select kind, ?, n, ?, ? from items where n = ?', property, place, value, item);
  }
}
