/** What a tab gathers and how it starts. A section of Details is one too, which gathers what belongs to a record. */
import type { Filter, SectionOfRecords } from '#backend/rules/definitions.ts';
import { type IconName, iconName } from '#calls/shapes/icons.ts';
import type { Ids } from './properties.ts';

/** A tab as pages.json has it. */
export interface SavedTab {
  readonly id: string;
  readonly name: string;
  readonly icon?: string;
  readonly views?: readonly string[];
  readonly data?: string;
  readonly nest?: readonly string[];
  readonly filter?: Filter;
  readonly picked?: Readonly<Record<string, readonly string[]>>;
  readonly sort?: string;
  readonly group?: string;
  readonly columns?: 'all' | 'used' | readonly string[];
  readonly options?: Readonly<Record<string, unknown>>;
}
type Section = Omit<SectionOfRecords, 'log' | 'views' | 'sort'> & Partial<Pick<SavedTab, 'views' | 'sort'>>;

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
  /** What the filters start with. */
  readonly picked: ReadonlyMap<string, readonly string[]>;
  readonly group?: string;
  /** What splits its records after that, in the list and the table. */
  readonly splits: readonly string[];
  /** Whether its records stand under each other there. */
  readonly nests: boolean;
  readonly sort?: { readonly by: string; readonly down: boolean };
  /** It is a section of a record. Where that is open already, no view opens another one beside itself. */
  readonly isSection?: true;
  /** The columns its board always has while it is grouped by `group`. */
  readonly columns: 'all' | 'used' | readonly string[];
}

/** Records under each other, and no property. */
const RECORDS = 'records';

/** A tab as a layout has it, with the IDs its properties and choices have in the project. */
export function tabFrom(saved: SavedTab | Section, ids: Ids): Tab {
  const { id, name, data = '', nest = [], group, sort, views, filter = {} } = saved;
  const property = (own: string) => ids.property('', own);
  const mapped = (all: Readonly<Record<string, unknown>>) =>
    new Map(
      Object.entries(all).map(([own, choices]) => [
        property(own),
        [choices].flat().map((choice) => ids.choice('', own, String(choice))),
      ]),
    );
  const columns = 'columns' in saved ? saved.columns : undefined;
  const options = 'options' in saved ? saved.options : undefined;
  const icon = 'icon' in saved ? iconName.safeParse(saved.icon).data : undefined;
  return {
    id,
    name,
    data,
    filter: mapped(filter),
    picked: mapped('picked' in saved ? (saved.picked ?? {}) : {}),
    splits: nest.filter((one) => one !== RECORDS).map(property),
    nests: nest.includes(RECORDS),
    columns: typeof columns === 'object' ? columns.map((one) => ids.choice('', group ?? '', one)) : (columns ?? 'used'),
    ...(icon !== undefined && { icon }),
    ...(views && { views }),
    ...(options && { options }),
    ...(group !== undefined && { group: property(group) }),
    ...(sort !== undefined && { sort: { by: property(sort.replace(/^-/u, '')), down: sort.startsWith('-') } }),
  };
}
