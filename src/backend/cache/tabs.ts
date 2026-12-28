/** What a tab gathers and how it starts. A section of Details is one too, which gathers what belongs to a record. */
import type { Filter, SectionOfRecords } from '#backend/rules/definitions.ts';
import { meant, partsOf } from '#backend/rules/filters.ts';
import type { IconName } from '#calls/shapes/icons.ts';
import type { Ids } from './properties.ts';

/** A tab as pages.json has it. */
export interface SavedTab {
  readonly id: string;
  readonly name: string;
  readonly icon?: IconName;
  readonly views?: readonly string[];
  readonly data?: string;
  readonly nest?: readonly string[];
  readonly filter?: Filter;
  readonly picked?: Filter;
  readonly sort?: string;
  readonly group?: string;
  readonly columns?: 'all' | 'used' | readonly string[];
  readonly options?: Readonly<Record<string, unknown>>;
}
type Section = Omit<SectionOfRecords, 'log' | 'views' | 'sort'> & Partial<Pick<SavedTab, 'views' | 'sort'>>;

/** Filters that somebody can change: what records have to have, and what they must not. */
export interface Picks {
  readonly filters: ReadonlyMap<string, readonly string[]>;
  readonly not: ReadonlyMap<string, readonly string[]>;
}

export interface Tab {
  readonly id: string;
  readonly name: string;
  readonly icon?: IconName;
  /** The name of a collection. Empty for a tab with a view that shows no records. */
  readonly data: string;
  /** Those the project names, also ones that nobody here has. */
  readonly views?: readonly string[];
  /** What only the views of extensions read. */
  readonly options?: SavedTab['options'];
  /** Which records it is about. Nobody can take that away. */
  readonly filter: ReadonlyMap<string, readonly string[]>;
  /** Those it is not about: whatever has any of these. */
  readonly not: ReadonlyMap<string, readonly string[]>;
  /** What the filters start with. */
  readonly picked: Picks;
  readonly group?: string;
  /** What splits its records after that, in the list and the table. */
  readonly splits: readonly string[];
  /** Whether its records stand under each other there. */
  readonly nests: boolean;
  readonly sort?: { readonly by: string; readonly down: boolean };
  /** It is in an open record, as a section or a tab. Where one is open already, no view opens another beside itself. */
  readonly isInRecord?: true;
  /** The columns its board always has while it is grouped by `group`. */
  readonly columns: 'all' | 'used' | readonly string[];
}

/** The types of records that a tab leaves, of all that its collection has. */
export function typesLeft({ filter, not }: Tab, types: readonly string[]): string[] {
  const refused = new Set(meant('type', not.get('type') ?? []));
  return meant('type', filter.get('type') ?? types).filter((type) => !refused.has(type));
}

/** Records under each other, and no property. */
const RECORDS = 'records';

/** A tab as a layout has it, with the IDs its properties and choices have in the project. */
export function tabFrom(saved: SavedTab | Section, ids: Ids): Tab {
  const { id, name, data = '', nest = [], group, sort, views } = saved;
  const filter = partsOf(saved.filter);
  const picked = partsOf('picked' in saved ? saved.picked : undefined);
  const mapped = (all: Iterable<readonly [property: string, choices: readonly string[]]>) =>
    new Map(Array.from(all, ([own, choices]) => [own, choices.map((one) => ids.choice('', own, one))]));
  const columns = 'columns' in saved ? saved.columns : undefined;
  const options = 'options' in saved ? saved.options : undefined;
  const icon = 'icon' in saved ? saved.icon : undefined;
  return {
    id,
    name,
    data,
    filter: mapped(filter.has),
    not: mapped(filter.not),
    picked: { filters: mapped(picked.has), not: mapped(picked.not) },
    splits: nest.filter((one) => one !== RECORDS),
    nests: nest.includes(RECORDS),
    columns: typeof columns === 'object' ? columns.map((one) => ids.choice('', group ?? '', one)) : (columns ?? 'used'),
    ...(icon !== undefined && { icon }),
    ...(views && { views }),
    ...(options && { options }),
    ...(group !== undefined && { group }),
    ...(sort !== undefined && { sort: { by: sort.replace(/^-/u, ''), down: sort.startsWith('-') } }),
  };
}
