/** A tab: its toolbar, and its records in the view it is in. */
import type { ComponentProps, ReactNode } from 'react';
import { readPlace, toAddress, usePlace } from '#page/data/address.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import { Guarded } from '#page/pieces/guarded.ts';
import { Says } from '#page/pieces/says.tsx';
import { Empty } from './empty.tsx';
import { useWidth } from './lay-out.ts';
import { List } from './list.tsx';
import { Toolbar } from './toolbar.tsx';
import { Wide } from './wide.tsx';

type OpenRecord = Parameters<ComponentProps<typeof List>['beside']>[0];

interface Props extends Pick<ComponentProps<typeof Toolbar>, 'place' | 'keeps' | 'found' | 'offers'> {
  tab: ComponentProps<typeof Empty>['tab'];
  list: ComponentProps<typeof List>['list'];
  /** Draws the record beside the list. Where there is only room for one of them, it has the way back. No section has a list. */
  beside?: (record: OpenRecord, back: { href: string; name: string } | null) => ReactNode;
}

/** From how wide on there is room for a record beside the list. */
const WIDE = 821;

const withoutOpen = () => toAddress({ ...readPlace(location.hash), on: undefined, step: undefined, sub: undefined });

export function View({ place, keeps, tab, list, found, offers, beside }: Props) {
  const [width, ref] = useWidth();
  const { on } = usePlace();
  const [, setView] = useMemory(memory.view, keeps);
  const view = found.asked.view ?? tab.first;
  const isNarrow = width !== null && width < WIDE;
  const isList = view === 'list' && beside !== undefined;
  const onView = (to: string) => {
    setView(to);
    if (beside && to !== 'list' && on !== undefined) location.hash = withoutOpen();
  };
  const empty = found.count === 0 ? <Empty found={found} tab={tab} /> : null;
  const failed = <Says>This view can’t be shown.</Says>;
  return (
    <div ref={ref} className="flex min-h-0 flex-1 flex-col">
      {!(isList && isNarrow && on !== undefined) && (
        <Toolbar
          place={place}
          keeps={keeps}
          found={found}
          offers={offers}
          views={tab.views}
          view={view}
          onView={onView}
        />
      )}
      {width !== null && (
        <Guarded key={view} of={found} instead={failed}>
          {isList ? (
            <List
              list={list}
              place={place}
              name={tab.name}
              isNarrow={isNarrow}
              beside={(record) => beside(record, isNarrow ? { href: withoutOpen(), name: tab.name } : null)}
              empty={empty}
            />
          ) : (
            <Wide view={view} name={tab.name} {...{ list, found, place, keeps, width, empty }} />
          )}
        </Guarded>
      )}
    </div>
  );
}
