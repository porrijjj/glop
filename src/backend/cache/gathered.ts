/** All that a tab gathers, before anybody searches or filters, and what one can filter, group and sort it by. */
import { meant, subtypesIn } from '#backend/rules/filters.ts';
import { Asks } from './asks.ts';
import type { Collection } from './collections.ts';
import { ID } from '#backend/files/ids.ts';
import type { Columns } from './columns.ts';
import type { Fact } from './database.ts';
import { ordered, ranked } from './order.ts';
import {
  CATEGORY,
  type Choice,
  isFilter,
  isOfUsers,
  isStanding,
  isStatus,
  isSubtype,
  ME,
  type Property,
} from './properties.ts';
import { every, type Test } from './scope.ts';
import type { Tab } from './tabs.ts';

export type Filters = ReadonlyMap<string, readonly string[]>;

/** What people mostly sort by. */
const LEADS = ['progress', 'at', 'created', 'name'];
const leadOf = ({ id }: Property) => (LEADS.includes(id) ? LEADS.indexOf(id) : LEADS.length);

/** A choice, with the item it is when it stands for a record. */
export type Option = Choice & { readonly item?: number };

interface More {
  /** Leaves only some of them, such as those that a record has under it. */
  readonly belongs?: Test | undefined;
  /** What stands inside others, such as replies in a comment. */
  readonly within?: ReadonlyMap<number, readonly number[]> | undefined;
  /** The ID of whoever asks, if anybody knows. */
  readonly me?: string | undefined;
  readonly withNames?: (says: string) => string; // puts the names into what an event says
  /** Those of the whole project, when `columns` has only some items. One can pick whatever anything in there says. */
  readonly whole?: Columns;
}

export class Gathered {
  readonly columns: Columns;
  readonly tab: Tab;
  readonly collection: Collection;
  readonly withNames: (says: string) => string;
  #items: readonly number[] | undefined;
  readonly #isOne: Test;
  readonly asks: Asks;
  readonly #more: More;
  readonly #options = new Map<string, readonly Option[]>();
  readonly #used = new Map<string, ReadonlyMap<Fact, number>>();

  constructor(columns: Columns, collection: Collection, tab: Tab, more: More = {}) {
    const { belongs = () => true, within = new Map(), me, withNames = String } = more;
    this.columns = columns;
    this.tab = tab;
    this.collection = collection;
    this.#more = more;
    this.withNames = withNames;
    this.asks = new Asks({ tab, property: (id) => this.property(id), column: this.column, me, within });
    this.#isOne = every([this.asks.found(), belongs]);
  }

  /** Those of them that a test leaves. */
  only = (belongs: Test): Gathered =>
    new Gathered(this.columns, this.collection, this.tab, { ...this.#more, within: undefined, belongs });

  /** All of them, in order. */
  get items(): readonly number[] {
    this.#items ??= this.#all().filter(this.#isOne);
    return this.#items;
  }

  get isEmpty(): boolean {
    return !this.#all().some(this.#isOne);
  }

  /** Everything in the collection. */
  #all = (): readonly number[] => this.columns.inOrder(this.collection.kinds);

  column = (property: string, columns = this.columns): ReturnType<Columns['column']> => {
    const { ofRecord } = this.property(property) ?? {};
    return ofRecord === undefined ? columns.column(property, this.collection.kinds) : columns.ofRecords(ofRecord);
  };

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

  /** What only goes with asset types that the tab leaves out isn't there. */
  #possible({ id, choices = [] }: Property): readonly Choice[] {
    const { filter, not } = this.tab;
    const [only, refused] = [subtypesIn(filter), subtypesIn(not)];
    return choices.filter((choice) => {
      const types = isSubtype(id) ? [choice.id] : choice.types;
      return !types || types.some((type) => (only.length === 0 || only.includes(type)) && !refused.includes(type));
    });
  }

  /** In the order that the project first said them, so every list of it has the same. */
  #asFirstSaid({ id }: Property, values: readonly Fact[]): Fact[] {
    const { number } = this.column(id, this.#more.whole);
    return values.toSorted((a, b) => (number(a) ?? 0) - (number(b) ?? 0));
  }

  /** One that nobody declared stands last with its ID, such as an asset type while its extension is missing. */
  #declared(property: Property): readonly Option[] {
    const { id } = property;
    const choices = this.#possible(property);
    const known = new Set<Fact>(['', ...choices.map((choice) => choice.id)]);
    const some = [...this.used(property).keys()].filter((value) => !known.has(value));
    const others = (some.length > 1 ? this.#asFirstSaid(property, some) : some).map(String);
    return [
      ...choices.filter((choice) => !choice.onlyUsed || this.items.some(this.asks.has(id, [choice.id]))),
      ...others.map((other) => ({ id: other, name: other })),
    ];
  }

  #choicesOf(property: Property): readonly Option[] {
    const { id, choices, from } = property;
    const { db } = this.columns;
    if (choices) return this.#declared(property);
    if (from !== undefined)
      return db
        .all<[string, string, number]>(
          "select id, name, n from items where type = ? and kind <> 'deleted' order by sort, id",
          from,
        )
        .map(([record, name, item]) => ({ id: record, name, item }));
    // Whatever the items of the collection say, which can be a record too. A tab may gather none that says it
    const column = this.column(id, this.#more.whole);
    const used = column.used();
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

  /** What no item has now, as far as there is a list of it: what is only there while it is used, and every user. */
  unused(property: Property): readonly Option[] {
    const used = new Set(this.options(property).map(({ id }) => id));
    const all: readonly Option[] = property.who
      ? this.columns.db
          .all<[string, string, number]>("select id, name, n from items where kind = 'team' order by sort, id")
          .map(([id, name, item]) => ({ id, name, item }))
      : this.#possible(property);
    return all.filter(({ id }) => !used.has(id));
  }

  /** A choice, whether an item has it or not. None once nobody can know it any more, such as a tag that was deleted. */
  known(property: Property, id: string): Option | undefined {
    const listed = [...this.options(property), ...this.unused(property)].find((option) => option.id === id);
    if (listed || property.choices) return listed;
    if (id === ME.id && isOfUsers(property)) return ME;
    const { from } = property;
    const [row] = this.columns.db.all<[string, number]>(
      "select name, n from items where id = ? and kind not in ('activity', 'deleted') and type = coalesce(?, type)",
      id,
      from ?? null,
    );
    if (row) return { id, name: row[0], item: row[1] };
    return from === undefined && !ID.test(id) ? { id, name: id } : undefined; // only a text, which is its own name
  }

  /**
   * The choices in the order a menu has them, also those that are `on` while no item has them. Statuses stand under the
   * status category they belong to.
   */
  inMenu(property: Property, on: readonly string[] = []): readonly Option[] {
    const own = this.options(property);
    const more = on.filter((id) => own.every((option) => option.id !== id));
    const all = [...own, ...more.flatMap((id) => this.known(property, id) ?? [])];
    const places = new Map(property.choices?.map(({ id }, place) => [id, place]));
    const placeOf = ({ id }: Option) => places.get(id) ?? places.size;
    const options = more.length > 0 ? all.toSorted((a, b) => placeOf(a) - placeOf(b)) : own;
    const above = isStatus(property) ? this.choosable(CATEGORY)?.choices : undefined;
    return above ? above.flatMap(({ id }) => options.filter(({ category }) => category === id)) : options;
  }

  /**
   * The choices one can filter by, which are those that some item has. An empty one is for having none. Of what goes with
   * asset types, an item of one of these `types` has to have it, if there are any.
   */
  filterable(property: Property, types: readonly string[] = []): string[] {
    const used = this.used(property);
    const only = this.tab.filter.get(property.id);
    const allowed = only && new Set(this.asks.meant(property.id, only));
    const isOfThese = this.asks.isOf(types);
    const isUsed = (choice: string) =>
      types.length === 0 ||
      !this.#typesOf(property, choice) ||
      this.items.some(every([this.asks.has(property.id, [choice]), isOfThese]));
    const own = this.options(property).filter(({ id }) => used.has(id) && (allowed?.has(id) ?? true) && isUsed(id));
    return [...own.map(({ id }) => id), ...(used.has('') ? [''] : [])];
  }

  /** Whether one can filter it by whoever asks, who comes before all names, also while no item has them. */
  isForMe(property: Property): boolean {
    if (!isOfUsers(property)) return false;
    const only = this.tab.filter.get(property.id);
    return !only || this.asks.meant(property.id, only).some((id) => [ME.id, this.#more.me].includes(id));
  }

  /** The asset types a choice goes with, when it doesn't go with any. */
  #typesOf = ({ id, choices }: Property, choice: string) =>
    isSubtype(id) ? undefined : choices?.find((one) => one.id === choice)?.types;

  /**
   * The filters that mean something here. One that no item matches stays. Only a choice that nobody knows any more is let go,
   * and one that goes with none of the asset types picked beside it.
   */
  fitting(filters: Filters): Filters {
    const types = subtypesIn(filters);
    const kept = Array.from(filters, ([id, choices]): [string, string[]] => {
      const property = this.property(id);
      if (!property || !isFilter(property)) return [id, []];
      if (property.kind !== 'choice') return [id, [...choices]];
      const fits = (choice: string) =>
        types.length === 0 || (this.#typesOf(property, choice)?.some((type) => types.includes(type)) ?? true);
      const isKnown = (choice: string) => choice === '' || this.known(property, choice) !== undefined;
      return [id, meant(id, choices).filter((choice) => isKnown(choice) && fits(choice))];
    });
    return new Map(kept.filter(([, choices]) => choices.length > 0));
  }

  /** The filters a tab starts with. One can name a status category, which picks the statuses that some item has. */
  startingFilters(): Filters {
    const picked = new Map([...this.tab.picked].filter(([id]) => this.choosable(id)));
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
    return this.property(id)?.kind !== 'reaction' && this.items.some((item) => column.of(item) !== undefined);
  }

  /** In the order they are offered: those people mostly want, where a record stands, then the rest. */
  sortable(): Property[] {
    const { order, properties } = this.collection;
    const own = properties.filter(({ id }) => id !== CATEGORY && id !== order.id);
    const all = [order, ...own.filter(isStanding), ...own.filter((one) => !isStanding(one))];
    return all.filter((property) => this.isSortable(property)).toSorted((a, b) => leadOf(a) - leadOf(b));
  }
}
