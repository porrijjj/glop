import { meant } from '#backend/rules/filters.ts';
import type { Filters, Gathered } from './gathered.ts';
import { CATEGORY } from './properties.ts';
import type { Picks } from './tabs.ts';

/** What decides which items are there, and in which order. */
export interface Arrangement extends Picks {
  /** A property, or `none`. */
  readonly group: string;
  readonly sort: string;
  readonly down: boolean;
}

/** The filters a tab starts with. One can name a status category, which picks the statuses that some item has. */
export function startsOf(gathered: Gathered): Picks {
  const status = gathered.choosable('status');
  const picked = (all: Filters): Filters => {
    const own = new Map([...all].filter(([id]) => gathered.choosable(id)));
    const categories = new Set(meant(CATEGORY, own.get(CATEGORY) ?? []));
    if (!status || categories.size === 0) return own;
    const named = gathered.options(status).filter(({ category }) => category !== undefined && categories.has(category));
    const used = named.filter(({ id }) => gathered.filterable(status).includes(id));
    const statuses = (used.length > 0 ? used : named).map(({ id }) => id);
    return new Map([['status', statuses], ...[...own].filter(([id]) => id !== CATEGORY)]);
  };
  const filters = picked(gathered.tab.picked.filters);
  // One that the tab picks both ways is a mistake, which its notice says
  const not = new Map([...picked(gathered.tab.picked.not)].filter(([id]) => !filters.has(id)));
  return gathered.fitting({ filters, not });
}

/** What somebody asked for, as far as it means something here. What leaves records out comes on top of what the tab starts with. */
export function usedIn(
  gathered: Gathered,
  starts: Picks,
  { filters, not = new Map() }: { readonly filters?: Filters | undefined; readonly not?: Filters | undefined },
): Picks {
  if (filters) return gathered.fitting({ filters, not });
  if (not.size === 0) return starts;
  const both = new Set([...starts.not.keys(), ...not.keys()]);
  const all = Array.from(both, (id): [string, string[]] => [
    id,
    [...(starts.not.get(id) ?? []), ...(not.get(id) ?? [])],
  ]);
  return gathered.fitting({ filters: starts.filters, not: new Map(all) });
}
