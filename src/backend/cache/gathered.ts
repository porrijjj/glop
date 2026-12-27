/** All that a tab gathers, before anybody searches or filters, and what one can filter, group and sort it by. */
import type { Collection } from './collections.ts';
import type { Column } from './column.ts';
import type { Columns } from './columns.ts';
import type { Fact } from './database.ts';
import { ordered, ranked } from './order.ts';
import { type Choice, isStatus, type Property } from './properties.ts';
import { every, has, meant, type Test } from './scope.ts';
import type { Tab } from './tabs.ts';

export type Filters = ReadonlyMap<string, readonly string[]>;

/** Which statuses are over and which are open. It says less than the status, so it is only a heading over them. */
export const CATEGORY = 'status-category';
const TYPE = 'asset-type';

/** What people mostly sort by. */
const LEADS = ['progress', 'at', 'created', 'name'];
const leadOf = ({ id }: Property) => (LEADS.includes(id) ? LEADS.indexOf(id) : LEADS.length);

/** A choice, with the item it is when it stands for a record. */
export type Option = Choice & { readonly item?: number };

export class Gathered {
  readonly columns: Columns;
  readonly tab: Tab;
  readonly collection: Collection;
  #items: readonly number[] | undefined;
  readonly #isOne: Test;
  readonly #within: ReadonlyMap<number, readonly number[]>;
  readonly #options = new Map<string, readonly Option[]>();
  readonly #used = new Map<string, ReadonlyMap<Fact, number>>();

  /**
   * `belongs` leaves only some of them, such as those that a record has under it. `within` has what stands inside others,
   * such as replies in a comment.
   */
  constructor(
    columns: Columns,
    collection: Collection,
    tab: Tab,
    belongs: readonly Test[] = [],
    within: ReadonlyMap<number, readonly number[]> = new Map(),
  ) {
    this.columns = columns;
    this.tab = tab;
    this.collection = collection;
    this.#within = within;
    this.#isOne = every([
      ...Array.from(tab.filter, ([property, choices]) => this.has(property, meant(property, choices))),
      ...belongs,
    ]);
  }

  /** All of them, in order. */
  get items(): readonly number[] {
    this.#items ??= this.#all().filter(this.#isOne);
    return this.#items;
  }

  get isEmpty(): boolean {
    return !this.#all().some(this.#isOne);
  }

  /** Everything in the collection. */
  #all(): readonly number[] {
    return this.columns.inOrder(this.collection.kinds);
  }

  column = (property: string): Column => this.columns.column(property, this.collection.kinds);

  /** Whether it has one of these choices, or something that stands inside it does. */
  has(property: string, choices: readonly string[]): Test {
    const isOne = has(this.column(property), choices);
    return this.#within.size === 0 ? isOne : (item) => isOne(item) || (this.#within.get(item)?.some(isOne) ?? false);
  }

  property(id: string | undefined): Property | undefined {
    const { order, properties } = this.collection;
    return id === order.id ? order : properties.find((property) => property.id === id);
  }

  /** One with a list of choices. Only those can split records, or filter them. */
  choosable(id: string | undefined): Property | undefined {
    const property = this.property(id);
    return property?.kind === 'choice' ? property : undefined;
  }

  /** How many items have each choice. An empty one is for having none. */
  used({ id }: Property): ReadonlyMap<Fact, number> {
    const known = this.#used.get(id);
    if (known) return known;
    const column = this.column(id);
    const counts = column.values.map(() => 0);
    let none = 0;
    for (const item of this.items) {
      const own = column.of(item);
      if (own === undefined) none += 1;
      else for (const number of typeof own === 'number' ? [own] : own) counts[number] = (counts[number] ?? 0) + 1;
    }
    const all = [...column.values.map((value, i) => [value, counts[i] ?? 0] as const), ['', none] as const];
    const used = new Map(all.filter(([, count]) => count > 0));
    this.#used.set(id, used);
    return used;
  }

  /** Every choice of a property, in order, whether an item of the tab has it or not. */
  options(property: Property): readonly Option[] {
    const known = this.#options.get(property.id) ?? this.#choicesOf(property);
    this.#options.set(property.id, known);
    return known;
  }

  /**
   * One that nobody declared stands last with its ID, such as an asset type while its extension is missing. What only goes
   * with asset types that the tab leaves out isn't there.
   */
  #declared(property: Property, all: readonly Choice[]): readonly Option[] {
    const { id } = property;
    const only = this.tab.filter.get(TYPE);
    const choices = all.filter((choice) => {
      const types = id === TYPE ? [choice.id] : choice.types;
      return !only || !types || types.some((type) => only.includes(type));
    });
    const known = new Set<Fact>(['', ...choices.map((choice) => choice.id)]);
    const others = [...this.used(property).keys()].filter((value) => !known.has(value)).map(String);
    return [
      ...choices.filter((choice) => !choice.onlyUsed || this.items.some(this.has(id, [choice.id]))),
      ...others.map((other) => ({ id: other, name: other })),
    ];
  }

  #choicesOf(property: Property): readonly Option[] {
    const { id, choices, from } = property;
    const { db } = this.columns;
    if (choices) return this.#declared(property, choices);
    // Whatever the items of the collection say, which can be a record too. A tab may gather none that says it
    const column = this.column(id);
    const used = column.used();
    if (from !== undefined)
      return db
        .all<[string, string, number]>(
          `select id, name, n from items where type = ? and kind <> 'deleted'
            and (kind <> 'left' or id in (select value from json_each(?))) order by sort, id`,
          from,
          JSON.stringify(used.map(([, value]) => value)),
        )
        .map(([record, name, item]) => ({ id: record, name, item }));
    const rows = db.all<[string, string, number]>(
      'select id, name, n from items where id in (select value from json_each(?))',
      JSON.stringify(used.map(([, value]) => value)),
    );
    const records = new Map(rows.map(([record, name, item]) => [record, { id: record, name, item }]));
    const named = used.map(([, value]): Option => {
      const said = String(value);
      return records.get(said) ?? { id: said, name: said };
    });
    const isRecords = named.some(({ item }) => item !== undefined);
    const places = isRecords
      ? ranked(named.map(({ name }) => name))
      : used.map(([number]) => column.ranks[number] ?? 0);
    return ordered(Array.from(named.keys()), (i) => places[i], false).flatMap((i) => named[i] ?? []);
  }

  /** The choices in the order a menu has them. Statuses stand under the status category they belong to. */
  inMenu(property: Property): readonly Option[] {
    const options = this.options(property);
    const above = isStatus(property) ? this.choosable(CATEGORY)?.choices : undefined;
    return above ? above.flatMap(({ id }) => options.filter(({ category }) => category === id)) : options;
  }

  /** The choices one can filter by, which are those that some item has. An empty one is for having none. */
  filterable(property: Property): string[] {
    const used = this.used(property);
    const only = this.tab.filter.get(property.id);
    const allowed = only && new Set(meant(property.id, only));
    const own = this.options(property).filter(({ id }) => used.has(id) && (allowed?.has(id) ?? true));
    return [...own.map(({ id }) => id), ...(used.has('') ? [''] : [])];
  }

  /** Whether a choice of asset type leaves this one. A choice that goes with some types says so. */
  fits(property: Property, choice: string, types: readonly string[]): boolean {
    const own = property.choices?.find(({ id }) => id === choice)?.types;
    if (property.id === TYPE || types.length === 0 || !own) return true;
    const isOne = every([this.has(property.id, [choice]), this.has(TYPE, types)]);
    return own.some((type) => types.includes(type)) && this.items.some(isOne);
  }

  /** The filters that mean something here. A choice nobody knows any more is let go, and so is one that no longer fits. */
  fitting(filters: Filters): Filters {
    const types = filters.get(TYPE) ?? [];
    const kept = Array.from(filters, ([id, choices]): [string, string[]] => {
      const property = this.choosable(id);
      if (!property) return [id, []];
      const known = new Set(this.options(property).map((option) => option.id));
      if (this.used(property).has('')) known.add('');
      const own = meant(id, choices).filter((choice) => known.has(choice) && this.fits(property, choice, types));
      return [id, own];
    });
    return new Map(kept.filter(([, choices]) => choices.length > 0));
  }

  /** The filters a tab starts with. One can name a status category, which picks the statuses that some item has. */
  startingFilters(): Filters {
    const { picked } = this.tab;
    const status = this.choosable('status');
    const categories = new Set(meant(CATEGORY, picked.get(CATEGORY) ?? []));
    if (!status || categories.size === 0) return this.fitting(picked);
    const own = this.options(status).filter(({ category }) => category !== undefined && categories.has(category));
    const used = own.filter(({ id }) => this.filterable(status).includes(id));
    const statuses = (used.length > 0 ? used : own).map(({ id }) => id);
    return this.fitting(new Map([['status', statuses], ...[...picked].filter(([id]) => id !== CATEGORY)]));
  }

  /** The properties to filter and group by: those with choices, unless all items say the same. `on` stays in any case. */
  offers(on: readonly string[] = []): Property[] {
    return this.collection.properties.filter((property) => {
      if (property.kind !== 'choice') return false;
      return on.includes(property.id) || [...this.used(property).values()].some((count) => count < this.items.length);
    });
  }

  /** Whether some item has a value to sort by. */
  isSortable({ id }: Property): boolean {
    if (id === this.collection.order.id) return true;
    const column = this.column(id);
    return this.items.some((item) => column.of(item) !== undefined);
  }

  /** In the order they are offered: those people mostly want, where a record stands, then the rest. */
  sortable(): Property[] {
    const { order, properties } = this.collection;
    const own = properties.filter(({ id }) => id !== CATEGORY && id !== order.id);
    const all = [order, ...own.filter(isStatus), ...own.filter((property) => !isStatus(property))];
    return all.filter((property) => this.isSortable(property)).toSorted((a, b) => leadOf(a) - leadOf(b));
  }
}
