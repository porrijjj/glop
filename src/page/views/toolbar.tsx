/** What stands above every view of a tab, always the same and in one row, which gives way step by step in little room. */
import { useRef, type ComponentProps } from 'react';
import type { Offers } from '#page/data/choices.ts';
import type { Found } from '#page/data/lines.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import { Search } from '#page/pieces/search.tsx';
import { Arrange } from './arrange.tsx';
import { FilterMenu, OnChip, useFilters } from './filter.tsx';
import { useGivingWay } from './lay-out.ts';
import { ViewSwitch } from './view-switch.tsx';
import { useThings } from './words.ts';

interface Props extends ComponentProps<typeof ViewSwitch> {
  place: string;
  /** The same for what belongs to a section wherever it is: its grouping and order. */
  keeps: string;
  found: Found;
  offers: Offers;
}

export function Toolbar({ place, keeps, found, offers, views, view, onView }: Props) {
  const [words = '', setWords] = useMemory(memory.search, place);
  const [group] = useMemory(memory.group, keeps);
  const [order] = useMemory(memory.order, keeps);
  const { filters, onReset } = useFilters(place, found, offers);
  const things = useThings(found);
  const { count, of } = found;
  const after = `${count === of ? '' : ` of ${of}`}${things.after(of)}`;

  const on = filters.filter(({ says }) => says !== '');
  const says = [
    count,
    after,
    filters.length,
    ...on.map((one) => `${one.way} ${one.says}`),
    !onReset,
    group === undefined,
    !order,
  ];
  const { ref, step } = useGivingWay(says.join('\n'));
  const all = useRef<HTMLDivElement>(null);
  const toFilter = () => all.current?.querySelector<HTMLElement>('[aria-haspopup]')?.focus();
  return (
    <div ref={all} className="toolbar relative flex-none text-2 whitespace-nowrap">
      <div ref={ref} className={`flex items-center all-stiff ${step > 3 ? 'gap-1' : 'gap-2'}`}>
        <div className={searches[Math.max(step, 2) - 2]}>
          <Search label={things.find} value={words} onChange={(to) => setWords(to === '' ? undefined : to)} />
        </div>
        {filters.length > 0 && <FilterMenu filters={filters} on={on.length} step={step} onReset={onReset} />}
        {step < 2 && on.map((one) => <OnChip key={one.property.id} filter={one} onRemoved={toFilter} />)}
        <output className={`ml-auto text-1 whitespace-pre text-soft tabular-nums ${step > 3 ? 'sr-only' : ''}`}>
          {count}
          {step < 3 && after}
        </output>
        {/* What happened is always in the order it happened */}
        {view.lines !== 'days' && (
          <Arrange keeps={keeps} found={found} offers={offers} isBoard={view.lines === 'columns'} step={step} />
        )}
        <ViewSwitch views={views} view={view} onView={onView} />
      </div>
    </div>
  );
}

/** The search box, until there is little room, in less room, and in the least there is. */
const searches = [
  'w-search',
  'max-w-search min-w-search-least gives-way',
  'takes-the-row mr-auto max-w-search min-w-search-icon gives-way',
];
