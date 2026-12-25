/** One list as somebody asked for it: which items are in it, in which order, and under which headings. */
import { definitions } from '#backend/rules/definitions.ts';
import { arrange, type Fold, type Heading, type Split } from './arrange.ts';
import { CATEGORY, type Filters, type Gathered, type Option } from './gathered.ts';
import { ordered } from './order.ts';
import { Column } from './column.ts';
import type { Property } from './properties.ts';
import { every, meant } from './scope.ts';
import { hasWords } from './words.ts';

/** What somebody chose. Anything left out is as the tab starts. */
export interface Chosen {
  readonly view: string;
  readonly words?: string | undefined;
  readonly filters?: Filters | undefined;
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

/** The day of a moment where this computer is. */
function dayOf(moment: string): string {
  const at = new Date(moment);
  return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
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
  readonly #view: string;
  /** What the tab starts with in this view. */
  readonly starts: Arrangement;
  /** What this list is made with. */
  readonly uses: Arrangement;
  /** Everything found, in order. */
  readonly items: readonly number[];

  constructor(gathered: Gathered, { view, words = '', filters, group, sort, down }: Chosen) {
    this.#gathered = gathered;
    this.#view = view;
    const { tab } = gathered;
    const usual = this.#sort(tab.sort?.by ?? 'at', tab.sort?.down);
    this.starts = { filters: gathered.startingFilters(), group: this.#group(), ...usual };
    const isAsTab = sort === undefined || sort === usual.sort;
    this.uses = {
      filters: filters ? gathered.fitting(filters) : this.starts.filters,
      group: this.#group(group),
      ...this.#sort(sort ?? usual.sort, down ?? (isAsTab && sort === undefined ? usual.down : undefined)),
    };
    const isFound = every([
      ...Array.from(this.uses.filters, ([property, choices]) => gathered.has(property, choices)),
      hasWords(words, gathered),
    ]);
    this.items = this.#inOrder(gathered.items.filter(isFound));
  }

  /** How to sort by a property. One that no item has a value for leaves them in their own order. */
  #sort(by: string, down?: boolean): Pick<Arrangement, 'sort' | 'down'> {
    const { collection } = this.#gathered;
    const property = this.#gathered.property(by);
    if (property && this.#gathered.isSortable(property)) return { sort: property.id, down: down ?? !isUp(property) };
    return { sort: collection.order.id, down: !isUp(collection.order) };
  }

  /** What splits the items first. A board always has columns, so there it is never nothing while anything can. */
  #group(chosen?: string): string {
    const { tab, collection } = this.#gathered;
    const own = this.#gathered.choosable(chosen) ?? this.#gathered.choosable(tab.group);
    if (own && chosen !== NONE) return own.id;
    if (this.#view !== 'board') return NONE;
    // Several types of record with statuses of their own have only the status category in common
    const isMixed = collection.kinds.length > 1 && meant('type', tab.filter.get('type') ?? []).length !== 1;
    const usual = tab.splits[0] ?? tab.group ?? (isMixed ? CATEGORY : 'status');
    const needed = this.#gathered.choosable(usual) ?? this.#gathered.choosable('status');
    return (
      (needed ?? this.#gathered.offers()[0] ?? collection.properties.find(({ kind }) => kind === 'choice'))?.id ?? NONE
    );
  }

  #inOrder(items: readonly number[]): readonly number[] {
    const { sort, down } = this.uses;
    const { order } = this.#gathered.collection;
    const property = this.#gathered.property(sort);
    if (!property || (sort === order.id && !down)) return items;
    return ordered(items, sort === order.id ? this.#byOrder(items) : this.#byValue(property), down);
  }

  /** Those with the same name, or from the same moment, have one place. */
  #byOrder(items: readonly number[]): (item: number) => number | undefined {
    const { columns } = this.#gathered;
    const places: number[] = [];
    let place = -1;
    let before: string | undefined;
    for (const item of items) {
      const sort = columns.order(item);
      if (sort !== before) place += 1;
      before = sort;
      places[item] = place;
    }
    return (item) => places[item];
  }

  /** By the first value of each. Choices have an order of their own. */
  #byValue(property: Property): (item: number) => number | undefined {
    const column = this.#gathered.column(property.id);
    const own = new Map(this.#gathered.options(property).map(({ id }, place) => [id, place]));
    const places = property.kind === 'choice' ? column.values.map((value) => own.get(String(value))) : column.ranks;
    return (item) => places[column.first(item) ?? -1];
  }

  /** What splits the items in this view, from the top. */
  #splits(): Split[] {
    if (this.#view === 'timeline') return [this.#days()];
    const levels = [...new Set([this.uses.group, ...this.#gathered.tab.splits])]
      .map((id) => this.#gathered.choosable(id))
      .filter((property) => property !== undefined);
    return (this.#nests() ? levels : levels.slice(0, 1)).map((property) => this.#split(property));
  }

  /** Only a list and a table have room for one under another. */
  #nests(): boolean {
    return this.#view === 'list' || this.#view === 'table';
  }

  #split(property: Property): Split {
    const { tab } = this.#gathered;
    const choices = this.#gathered.options(property).filter((option) => this.#isAskedFor(property, option));
    const isBoardOfTab = this.#view === 'board' && property.id === tab.group;
    const always = isBoardOfTab && tab.columns === 'all' ? choices.map(({ id }) => id) : tab.columns;
    const column = this.#gathered.column(property.id);
    return {
      property: property.id,
      choices,
      always: new Set(isBoardOfTab && typeof always === 'object' ? always : []),
      of: placesIn(column, choices),
    };
  }

  /** Whether the filters leave a choice. A status goes with its status category, and the other way round. */
  #isAskedFor({ id }: Property, option: Option): boolean {
    const leaves = (property: string, isFine: (choices: ReadonlySet<string>) => boolean) =>
      [this.#gathered.tab.filter, this.uses.filters].every((filters) => {
        const choices = new Set(meant(property, filters.get(property) ?? []));
        return choices.size === 0 || isFine(choices);
      });
    if (!leaves(id, (choices) => choices.has(option.id))) return false;
    const { category } = option;
    if (category !== undefined) return leaves(CATEGORY, (choices) => choices.has(category));
    if (id !== CATEGORY) return true;
    const status = this.#gathered.choosable('status');
    const statuses = status ? this.#gathered.options(status).filter((one) => one.category === option.id) : [];
    return leaves('status', (choices) => statuses.some((one) => choices.has(one.id)));
  }

  /** Events under the day they happened on. */
  #days(): Split {
    const { columns, collection } = this.#gathered;
    const days = new Column();
    for (const item of this.items) days.add(item, dayOf(columns.order(item)));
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
    const { columns, tab } = this.#gathered;
    return arrange({
      items: this.items,
      splits: this.#splits(),
      parentsOf: tab.nests && this.#nests() ? this.#parents() : undefined,
      folds,
      idOf: columns.id,
    });
  }
}
