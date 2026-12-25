/** What a tab can be filtered by, as menus. */
import type { PropertyId } from '#calls/shapes/ids.ts';
import type { Offers } from '#page/data/choices.ts';
import type { Found } from '#page/data/lines.ts';
import { saysOf, several, type Choice, type MenuRow } from '#page/pieces/choices.ts';
import { iconOf } from '#page/pieces/icons.ts';
import { namedIn, type Named, type Property, type useSetupById } from './named.ts';

type Filters = Found['uses']['filters'];

export interface Filter {
  property: Property;
  /** What is chosen of it, in a few words. Empty for one that isn't on. */
  says: string;
  rows: ReturnType<typeof several>;
  onRemove: () => void;
}

interface Asked {
  byId: ReturnType<typeof useSetupById>;
  offers: Offers;
  uses: Filters;
  onFilter: (filters: Filters) => void;
}

/** Everything a tab can be filtered by. The same rows open from Filter and from a filter that is on. */
export function filtersOf({ byId, offers, uses, onFilter }: Asked): Filter[] {
  return offers.filters.flatMap((id) => {
    const property = byId.properties.get(id);
    if (!property) return [];
    const picked = (uses[id] ?? []).map(String);
    const offered = [...new Set([...(offers.choices[id] ?? picked).map(String), ...picked])];
    const all = offered.map((choice) => namedIn(byId, offers.names, property, choice));
    const options =
      String(id) === 'status' ? underCategories(byId, all) : all.map(({ id: own, name }) => ({ id: own, name }));
    const onPick = (choices: readonly string[]) => onFilter(withFilter(uses, id, choices));
    return [
      {
        property,
        says: saysOf({ options, picked }),
        rows: several({ every: 'Any', options, picked, onPick }),
        onRemove: () => onPick([]),
      },
    ];
  });
}

function withFilter(uses: Filters, id: PropertyId, choices: readonly string[]): Filters {
  const { [id]: _, ...others } = uses;
  return choices.length > 0 ? { ...others, [id]: choices } : others;
}

/** Each status category is a heading over its statuses. One with a single status isn't there, since that says as much. */
function underCategories({ properties }: Asked['byId'], statuses: readonly Named[]): Choice[] {
  const categories = properties.get('status-category')?.choices ?? [];
  return statuses.map(({ id, name, category, ...tone }) => {
    const heading = categories.find((one) => String(one.id) === category);
    const isAlone = statuses.filter((other) => other.category === category).length < 2;
    const status = { tone: tone.tone ?? 'plain', hollow: tone.hollow ?? false } as const;
    return {
      id,
      name,
      status,
      ...(heading && !isAlone && { heading: { id: String(heading.id), name: heading.name } }),
    };
  });
}

export const filterRows = (filters: readonly Filter[]): MenuRow[] =>
  filters.map(({ property: { id, name, icon }, says, rows }) => ({
    id,
    name,
    says,
    opens: rows,
    ...(icon !== undefined && { icon: iconOf(icon) }),
  }));

type Listed = Readonly<Record<string, readonly unknown[]>>;

/** Whether both have the same choices, in any order. */
export const sameFilters = (a: Listed, b: Listed) => {
  const inOrder = (filters: Listed) =>
    Object.entries(filters)
      .flatMap(([id, all]) => all.map((one) => `${id} ${String(one)}`))
      .toSorted()
      .join('\n');
  return inOrder(a) === inOrder(b);
};
