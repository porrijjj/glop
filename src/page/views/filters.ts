/** What a tab can be filtered by, as menus. */
import type { PropertyId } from '#calls/shapes/ids.ts';
import type { Offers } from '#page/data/choices.ts';
import type { Picks } from '#page/data/lines.ts';
import { saysOf, several, type Choice, type MenuRow, type Way } from '#page/pieces/choices.ts';
import { isStatus, namedIn, type Named, type Property, type useSetupById } from './named.ts';

type Filters = Picks['filters'];

export interface Filter {
  property: Property;
  way: Way;
  /** What is chosen of it, in a few words. Empty for one that isn't on. */
  says: string;
  rows: ReturnType<typeof several>;
  onRemove: () => void;
}

interface Asked {
  byId: ReturnType<typeof useSetupById>;
  offers: Offers;
  /** In `not`, a property with nothing ticked is one that somebody has only turned around. */
  uses: Picks;
  onFilter: (to: Picks) => void;
}

/** Everything a tab can be filtered by. The same rows open from Filter and from a filter that is on. */
export function filtersOf({ byId, offers, uses, onFilter }: Asked): Filter[] {
  return offers.filters.flatMap((id) => {
    const property = byId.properties.get(id);
    if (!property) return [];
    const way: Way = id in uses.not ? 'is not' : 'is';
    const picked = ((way === 'is' ? uses.filters : uses.not)[id] ?? []).map(String);
    const offered = [...new Set([...(offers.choices[id] ?? picked).map(String), ...picked])];
    const all = offered.map((choice) => namedIn(byId, offers.names, property, choice));
    const options = isStatus(property)
      ? underHeadings(property, all)
      : all.map(({ id: own, name }) => ({ id: own, name }));
    const pick = (to: Way, choices: readonly string[]) => onFilter(withFilter(uses, id, { [to]: choices }));
    const onPick = (choices: readonly string[]) => pick(way, choices);
    const turn = { way, onTurn: (to: Way) => pick(to, picked) };
    return [
      {
        property,
        way,
        says: saysOf({ options, picked }),
        rows: several({ every: 'Any', options, picked, onPick, turn, isComing: offers.choices[id] === undefined }),
        onRemove: () => onFilter(withFilter(uses, id, {})),
      },
    ];
  });
}

/** A property is filtered one way at a time, so what it had is gone both ways. */
function withFilter(
  uses: Picks,
  id: PropertyId,
  { is = [], 'is not': isNot }: Partial<Record<Way, readonly string[]>>,
) {
  const { [id]: _, ...filters } = uses.filters;
  const { [id]: _not, ...not } = uses.not;
  return { filters: is.length > 0 ? { ...filters, [id]: is } : filters, not: isNot ? { ...not, [id]: isNot } : not };
}

/** Without the properties that have nothing ticked. */
export const ticked = (filters: Filters): Filters =>
  Object.fromEntries(Object.entries(filters).filter(([, choices]) => choices.length > 0));

/** The same with nothing ticked. */
export const unticked = (filters: Filters): Filters => Object.fromEntries(Object.keys(filters).map((id) => [id, []]));

/** Each status category is a heading over its statuses. One with a single status isn't there, since that says as much. */
function underHeadings({ headings = [] }: Property, statuses: readonly Named[]): Choice[] {
  return statuses.map(({ id, name, category, ...tone }) => {
    const heading = headings.find((one) => String(one.id) === category);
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
  filters.map(({ property: { id, name, icon }, way, says, rows }) => ({
    id,
    name,
    says: says === '' ? '' : `${way} ${says}`,
    opens: rows,
    ...(icon !== undefined && { icon }),
  }));

type Listed = Readonly<Record<string, readonly unknown[]>>;

const inOrder = (filters: Listed) =>
  Object.entries(filters)
    .flatMap(([id, all]) => all.map((one) => `${id} ${String(one)}`))
    .toSorted()
    .join('\n');

type Both = Readonly<Record<keyof Picks, Listed>>;

/** Whether both have the same choices each way, in any order. */
export const sameFilters = (a: Both, b: Both) =>
  inOrder(a.filters) === inOrder(b.filters) && inOrder(a.not) === inOrder(b.not);
