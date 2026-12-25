/** A tab: its toolbar, and its records in the view it is in. */
import type { ComponentProps, ReactNode } from 'react';
import { readPlace, toAddress, usePlace } from '#page/data/address.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import { Board } from './board.tsx';
import { Empty } from './empty.tsx';
import { Grid } from './grid.tsx';
import { useWidth } from './lay-out.ts';
import { List } from './list.tsx';
import { RecordTable } from './record-table.tsx';
import { Toolbar } from './toolbar.tsx';

type OpenRecord = Parameters<ComponentProps<typeof List>['beside']>[0];

interface Props extends Pick<ComponentProps<typeof Toolbar>, 'place' | 'found' | 'offers'> {
  tab: ComponentProps<typeof Empty>['tab'];
  list: ComponentProps<typeof List>['list'];
  /** Draws the record beside the list. Where there is only room for one of them, it has the way back. */
  beside: (record: OpenRecord, back: string | null) => ReactNode;
}

/** From how wide on there is room for a record beside the list. */
const WIDE = 821;

const withoutOpen = () => toAddress({ ...readPlace(location.hash), on: undefined, step: undefined, sub: undefined });

export function View({ place, tab, list, found, offers, beside }: Props) {
  const [width, ref] = useWidth();
  const { on } = usePlace();
  const [, setView] = useMemory(memory.view, place);
  const view = found.asked.view ?? tab.first;
  const isNarrow = width !== null && width < WIDE;
  const isList = view === 'list';
  const onView = (to: string) => {
    setView(to);
    if (to !== 'list' && on !== undefined) location.hash = withoutOpen();
  };
  const empty = found.count === 0 ? <Empty found={found} tab={tab} /> : null;
  return (
    <div ref={ref} className="flex min-h-0 flex-1 flex-col">
      {!(isList && isNarrow && on !== undefined) && (
        <Toolbar place={place} found={found} offers={offers} views={tab.views} view={view} onView={onView} />
      )}
      {width !== null &&
        (isList ? (
          <List
            list={list}
            place={place}
            name={tab.name}
            isNarrow={isNarrow}
            beside={(record) => beside(record, isNarrow ? withoutOpen() : null)}
            empty={empty}
          />
        ) : (
          <Wide view={view} list={list} found={found} place={place} name={tab.name} width={width} empty={empty} />
        ))}
    </div>
  );
}

interface WideProps extends ComponentProps<typeof Grid>, ComponentProps<typeof RecordTable> {
  view: string;
}

/** The views that have all of the room, where a record opens over them. */
function Wide({ view, width, empty, ...props }: WideProps) {
  if (view === 'table' && empty === null) return <RecordTable {...props} />;
  // What a board always has is there without any records
  if (view === 'board' && props.found.groups.length > 0) return <Board {...props} />;
  return <Grid {...props} width={width} empty={empty} />;
}
