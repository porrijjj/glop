/** The menu that filters a tab, and the filters that are on. */
import type { Offers } from '#page/data/choices.ts';
import type { Found, Picks } from '#page/data/lines.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import { Chip } from '#page/pieces/chip.tsx';
import { Resettable } from '#page/pieces/joined.tsx';
import { Menu } from '#page/pieces/menu.tsx';
import { filterRows, filtersOf, sameFilters, unticked, type Filter } from './filters.ts';
import { roomAt } from './lay-out.ts';
import { useSetupById } from './named.ts';

export function useFilters(place: string, found: Found, offers: Offers) {
  const byId = useSetupById();
  const [chosen, choose] = useMemory(memory.filters, place);
  const { asked, starts } = found;
  // An answer can let go of some that no longer fit. Until it is here, it is what was chosen
  const wanted = chosen ?? starts;
  const { filters = starts.filters, not = starts.not } = asked;
  const now = sameFilters({ filters, not }, wanted) ? found.uses : wanted;
  // One that is turned around stays so, also with nothing ticked
  const uses = { filters: now.filters, not: { ...unticked(wanted.not), ...now.not } };
  const onFilter = (to: Picks) => {
    const isTurned = Object.values(to.not).some((choices) => choices.length === 0);
    choose(sameFilters(to, starts) && !isTurned ? undefined : to);
  };
  return {
    filters: filtersOf({ byId, offers, uses, onFilter }),
    onReset: sameFilters(uses, starts) ? undefined : () => choose(),
  };
}

interface FilterMenuProps {
  filters: readonly Filter[];
  /** How many are on. */
  on: number;
  step: number;
  onReset: (() => void) | undefined;
}

export function FilterMenu({ filters, on, step, onReset }: FilterMenuProps) {
  const isNumber = step > 1 && on > 0;
  const number = (
    <span className="font-3 text-blue tabular-nums">
      <span className="sr-only">Filter, </span>
      {on}
      <span className="sr-only"> active</span>
    </span>
  );
  return (
    <span className="flex-none">
      <Resettable what="filters" onReset={onReset} {...roomAt(step)}>
        <Menu
          icon="filter"
          name="Filter"
          label={isNumber ? `Filter (${on} active)` : 'Filter'}
          rows={{ kind: 'plain', rows: filterRows(filters) }}
          {...roomAt(step)}
        >
          {isNumber ? number : step < 1 ? 'Filter' : undefined}
        </Menu>
      </Resettable>
    </span>
  );
}

export function OnChip({
  filter: { property, way, says, rows, onRemove },
  onRemoved,
}: {
  filter: Filter;
  onRemoved: () => void;
}) {
  const { name, icon } = property;
  const remove = () => {
    onRemoved(); // before this one goes, with the focus in it
    onRemove();
  };
  return (
    <span className="flex-none">
      <Chip name={name} {...(icon !== undefined && { icon })} way={way} says={says} rows={rows} onRemove={remove} />
    </span>
  );
}
