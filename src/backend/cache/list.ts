/** One list as somebody asked for it: which items are in it, in which order, and under which headings. */
import { definitions, onCard, slotsOf, standings } from '#backend/rules/definitions.ts';
import { arrange, type Fold, type Heading, type Split } from './arrange.ts';
import type { Filters, Gathered } from './gathered.ts';
import type { Option } from './options.ts';
import { ordered } from './order.ts';
import { Column } from './column.ts';
import { CATEGORY, isStanding, type Property } from './properties.ts';
import { Refused } from './refused.ts';
import { widestOf } from './widest.ts';
import { hasWords } from './words.ts';

/** What somebody chose. Anything left out is as the tab starts. */
export interface Chosen {
  /** What the view it is for says of itself. */
  readonly view: {
    readonly lines: 'groups' | 'columns' | 'days';
    readonly nests?: boolean | undefined;
    readonly widest?: boolean | undefined;
  };
  readonly words?: string | undefined;
  readonly filters?: Filters | undefined;
  /** Leaves out whatever has any of these. */
  readonly not?: Filters | undefined;
  /** The IDs of items that stay, whatever the words and filters say. */
  readonly keep?: readonly string[] | undefined;
  readonly group?: string | undefined;
  readonly sort?: string | undefined;
  readonly down?: boolean | undefined;
}

/** What decides which items are there, and in which order. */
export interface Arrangement {
  readonly filters: Filters;
  /** A property, or `none`. */
  readonly group: string;
  readonly sort: string;
  readonly down: boolean;
}

const NONE = 'none';

/** Those that start with the first or the lowest. All others start with the newest or the highest. */
const isUp = ({ kind }: Property) => kind === 'choice' || kind === 'text';

const two = (part: number) => String(part).padStart(2, '0');

interface Day {
  readonly id: string;
  /** Its first moment, and that of the next one. */
  readonly from: string;
  readonly to: string;
}

/** The day of a moment where this computer is. */
function dayOf(moment: string): Day {
  const at = new Date(moment);
  const [year, month, day] = [at.getFullYear(), at.getMonth(), at.getDate()];
  return {
    id: `${year}-${two(month + 1)}-${two(day)}`,
    from: new Date(year, month, day).toISOString(),
    to: new Date(year, month, day + 1).toISOString(),
  };
}

/** Which of some choices an item has, by their places. */
function placesIn(column: Column, choices: readonly { readonly id: string }[]): Split['of'] {
  const places = new Map(choices.map(({ id }, place) => [id, place]));
  const own = column.values.map((value) => [places.get(String(value)) ?? []].flat());
  return (item) => {
    const numbers = column.of(item);
    if (typeof numbers === 'object') return numbers.flatMap((number) => own[number] ?? []);
    return own[numbers ?? -1] ?? [];
  };
}

export class List {
  readonly #gathered: Gathered;
  readonly #view: Chosen['view'];
  readonly #not: Filters;
  /** What the tab starts with in this view. */
  readonly starts: Arrangement;
  /** What this list is made with. */
  readonly uses: Arrangement;
  /** Everything found, in order. */
  readonly items: readonly number[];
  #columns: readonly string[] | undefined;
  #widest: ReadonlyMap<string, number> | undefined;

  constructor(
    gathered: Gathered,
    { view, words = '', filters, not = new Map(), keep = [], group, sort, down }: Chosen,
  ) {
    this.#gathered = gathered;
    this.#view = view;
    const { tab, collection } = gathered;
    if (view.lines === 'days' && !collection.happened)
      throw new Refused(`${tab.name} shows records; timeline view is only available for activity`);
    const [end = collection.order.id] = collection.types.flatMap((type) => slotsOf(type).end ?? []);
    const usual = this.#sort(tab.sort?.by ?? end, tab.sort?.down);
    this.starts = { filters: gathered.startingFilters(), group: this.#group(), ...usual };
    // A property that is gone sorts nothing, so then it is as the tab starts
    const by = gathered.property(sort) ? sort : undefined;
    this.uses = {
      filters: filters ? gathered.fitting(filters) : this.starts.filters,
      group: this.#group(group),
      ...(by === undefined
        ? { ...usual, ...(sort === undefined && down !== undefined && { down }) }
        : this.#sort(by, down)),
    };
    this.#not = not;
    const isFound = gathered.asks.found([
      ...gathered.asks.having(this.uses.filters),
      ...gathered.asks.lacking(not),
      hasWords(words, gathered),
    ]);
    const kept = new Set(keep.map(gathered.columns.item));
    this.items = this.#inOrder(gathered.items.filter((item) => isFound(item) || kept.has(item)));
  }

  /** The properties that a table shows and that say something here. The epic of an epic is itself, which says nothing. */
  get columns(): readonly string[] {
    this.#columns ??= this.#saying();
    return this.#columns;
  }

  /** For each column the item whose value needs the most room. None in a view that has no use for it. */
  get widest(): ReadonlyMap<string, number> | undefined {
    if (this.#view.widest === true) this.#widest ??= widestOf(this.items, this.columns, this.#gathered);
    return this.#widest;
  }

  #saying(): readonly string[] {
    const { collection, column, columns } = this.#gathered;
    const { slots, inTable = [], properties } = collection;
    const shown = new Set([...Object.values(slots).flatMap(onCard), ...inTable]);
    const own = properties.map(({ id }) => id).filter((id) => shown.has(id));
    const inOrder = [...own.filter((id) => standings.has(id)), ...own.filter((id) => !standings.has(id))];
    return inOrder.filter((id) => {
      const { of, values } = column(id);
      return this.items.some((item) => {
        const said = of(item);
        return said !== undefined && (typeof said === 'object' || values[said] !== columns.id(item));
      });
    });
  }

  /** How to sort by a property. One that no item has a value for leaves them in their own order. */
  #sort(by: string, down?: boolean): Pick<Arrangement, 'sort' | 'down'> {
    const { collection } = this.#gathered;
    const property = this.#gathered.property(by);
    if (property && this.#gathered.isSortable(property)) return { sort: property.id, down: down ?? !isUp(property) };
    return { sort: collection.order.id, down: !isUp(collection.order) };
  }

  /** What splits the items first. Columns need something, so for them it is never nothing while anything can. */
  #group(chosen?: string): string {
    const { tab, collection } = this.#gathered;
    const own = this.#gathered.choosable(chosen) ?? this.#gathered.choosable(tab.group);
    if (own && chosen !== NONE) return own.id;
    if (this.#view.lines !== 'columns') return NONE;
    // Several types of record with statuses of their own have only the status category in common
    const isMixed = collection.kinds.length > 1 && this.#gathered.asks.typesOf(collection.types).length !== 1;
    const status = collection.properties.find(isStanding);
    const usual = tab.splits[0] ?? tab.group ?? (isMixed ? CATEGORY : status?.id);
    const needed = this.#gathered.choosable(usual) ?? status;
    return (
      (needed ?? this.#gathered.offers()[0] ?? collection.properties.find(({ kind }) => kind === 'choice'))?.id ?? NONE
    );
  }

  #inOrder(items: readonly number[]): readonly number[] {
    const { sort, down } = this.uses;
    const { order } = this.#gathered.collection;
    const property = this.#gathered.property(sort);
    if (!property || (sort === order.id && !down)) return items;
    return sort === order.id ? this.#lastFirst(items) : ordered(items, this.#byValue(property), down);
  }

  /** The other way round, but those with the same name, or from the same moment, stay as they are. */
  #lastFirst(items: readonly number[]): readonly number[] {
    const { columns } = this.#gathered;
    const all: number[] = [];
    let end = items.length;
    for (let i = end - 1; i >= 0; i -= 1) {
      if (i > 0 && columns.order(items[i - 1] ?? 0) === columns.order(items[i] ?? 0)) continue;
      for (let same = i; same < end; same += 1) all.push(items[same] ?? 0);
      end = i;
    }
    return all;
  }

  /** By the first value of each. Choices have an order of their own. */
  #byValue(property: Property): (item: number) => number | undefined {
    const column = this.#gathered.column(property.id);
    const places = property.kind === 'choice' ? this.#choicePlaces(property, column) : column.ranks;
    return (item) => places[column.first(item) ?? -1];
  }

  #choicePlaces(property: Property, { values }: Column): (number | undefined)[] {
    const own = new Map(this.#gathered.options(property).map(({ id }, place) => [id, place]));
    return values.map((value) => own.get(String(value)));
  }

  /** What splits the items in this view, from the top. */
  #splits(): Split[] {
    if (this.#view.lines === 'days') return [this.#days()];
    const levels = [...new Set([this.uses.group, ...this.#gathered.tab.splits])]
      .map((id) => this.#gathered.choosable(id))
      .filter((property) => property !== undefined);
    return (this.#view.nests === true ? levels : levels.slice(0, 1)).map((property) => this.#split(property));
  }

  /** Whether records can stand under each other here, as the tab says. */
  get nests(): boolean {
    return this.#gathered.tab.nests && this.#view.nests === true;
  }

  #split(property: Property): Split {
    const { tab } = this.#gathered;
    const choices = this.#gathered.options(property).filter((option) => this.#isAskedFor(property, option));
    const hasOwnColumns = this.#view.lines === 'columns' && property.id === tab.group;
    const always = hasOwnColumns && tab.columns === 'all' ? choices.map(({ id }) => id) : tab.columns;
    const column = this.#gathered.column(property.id);
    return {
      property: property.id,
      choices,
      always: new Set(hasOwnColumns && typeof always === 'object' ? always : []),
      of: placesIn(column, choices),
    };
  }

  /** Whether the filters leave a choice. A status goes with its status category, and the other way round. */
  #isAskedFor({ id }: Property, option: Option): boolean {
    const leaves = (property: string, isFine: (choices: ReadonlySet<string>) => boolean) =>
      [this.#gathered.tab.filter, this.uses.filters].every((filters) => {
        const choices = new Set(this.#gathered.asks.meant(property, filters.get(property) ?? []));
        return choices.size === 0 || isFine(choices);
      });
    const isRefused = (property: string, choice: string) =>
      [this.#gathered.tab.not, this.#not].some((filters) =>
        this.#gathered.asks.meant(property, filters.get(property) ?? []).includes(choice),
      );
    if (isRefused(id, option.id) || !leaves(id, (choices) => choices.has(option.id))) return false;
    const { category } = option;
    if (category !== undefined)
      return !isRefused(CATEGORY, category) && leaves(CATEGORY, (choices) => choices.has(category));
    if (id !== CATEGORY) return true;
    const status = this.#gathered.choosable('status');
    const own = status ? this.#gathered.options(status).filter((one) => one.category === option.id) : [];
    const statuses = own.filter((one) => !isRefused('status', one.id));
    if (statuses.length === 0 && own.length > 0) return false;
    return leaves('status', (choices) => statuses.some((one) => choices.has(one.id)));
  }

  /** Events under the day they happened on. */
  #days(): Split {
    const { columns, collection } = this.#gathered;
    const days = new Column();
    const late = this.#gathered.column(collection.order.id);
    let day: Day | undefined;
    for (const item of this.items) {
      const at = late.values[late.first(item) ?? -1];
      const moment = at === undefined ? columns.order(item) : new Date(Number(at)).toISOString();
      // They stand in the order they happened, so the next one is mostly from the same day
      if (!day || moment < day.from || moment >= day.to) day = dayOf(moment);
      days.add(item, day.id);
    }
    const choices = days.values.map((id) => ({ id: String(id) }));
    return { property: collection.order.id, choices, always: new Set(), of: placesIn(days, choices) };
  }

  /** What each item sits under, in every way that both are in this list. */
  #parents(): (item: number) => readonly number[] {
    const { columns, collection } = this.#gathered;
    const ways = definitions.parents
      .filter(({ parent }) => collection.types.includes(parent))
      .map(({ id }) => this.#gathered.column(id));
    const above = ways.map((way) => way.values.map((id) => columns.item(String(id)) ?? []));
    return (item) => {
      const all = ways.flatMap((way, i) => [way.of(item) ?? []].flat().flatMap((number) => above[i]?.[number] ?? []));
      return all.length === 0 ? all : all.filter((parent) => parent !== item);
    };
  }

  /** Its headings with their lines. */
  headings(folds: readonly Fold[]): Heading[] {
    const { columns } = this.#gathered;
    return arrange({
      items: this.items,
      splits: this.#splits(),
      parentsOf: this.nests ? this.#parents() : undefined,
      folds,
      idOf: columns.id,
    });
  }
}
