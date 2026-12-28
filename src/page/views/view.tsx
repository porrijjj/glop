/** A tab: its toolbar, and its records in the view it is in. */
import type { ComponentProps, ReactNode } from 'react';
import { NOTHING_INSIDE, readPlace, toAddress, usePlace } from '#page/data/address.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import { useViews, type View as Known } from '#page/data/views.ts';
import { Beside } from './beside.tsx';
import { DrawnAlone, DrawnView } from './drawn-view.tsx';
import { Empty, InPlaceOf, isEmpty } from './empty.tsx';
import { useWidth } from './lay-out.ts';
import { Toolbar } from './toolbar.tsx';
import type { GivenView } from './view-code.ts';

type Open = NonNullable<GivenView['open']>;

interface Props extends Pick<GivenView, 'list' | 'place' | 'keeps'> {
  tab: ComponentProps<typeof Empty>['tab'];
  offers: ComponentProps<typeof Toolbar>['offers'];
  /** Draws a record beside a view that opens them there. Where there is only room for one of them, it has the way back. No section has such a view. */
  beside?: (record: Open, back: { href: string; name: string } | null) => ReactNode;
}

const NO_OPTIONS = {};

/** A tab with a view that shows no records, so nothing else is in it. */
export function ViewAlone({
  view,
  tab: { name, options = NO_OPTIONS },
}: {
  view: Known;
  tab: Pick<Props['tab'], 'name' | 'options'>;
}) {
  const [width, ref] = useWidth();
  return (
    <div ref={ref} className="flex min-h-0 flex-1 flex-col">
      {width !== null && <DrawnAlone {...{ view, name, width, options }} />}
    </div>
  );
}

/** From how wide on there is room for a record beside a view. */
const WIDE = 821;

const withoutOpen = () => toAddress({ ...readPlace(location.hash), on: undefined, ...NOTHING_INSIDE });

export function View({ place, keeps, tab, list, offers, beside }: Props) {
  const { found } = list;
  const [width, ref] = useWidth();
  const { on } = usePlace();
  const [, setView] = useMemory(memory.view, keeps);
  const views = useViews(tab.views);
  const view = views.find(({ id }) => id === found.asked.view) ?? views.find(({ id }) => id === tab.first);
  if (!view) return null;
  const isNarrow = width !== null && width < WIDE;
  const isBeside = view.opens === 'beside' && beside !== undefined;
  const onView = (to: string) => {
    setView(to);
    const { opens } = views.find(({ id }) => id === to) ?? {};
    if (beside && opens !== 'beside' && on !== undefined) location.hash = withoutOpen();
  };
  const empty = isEmpty(found) ? (
    <InPlaceOf view={view}>
      <Empty found={found} tab={tab} />
    </InPlaceOf>
  ) : null;
  const { name, options = NO_OPTIONS } = tab;
  const drawn = (room: number, open?: Open) => (
    <DrawnView {...{ view, list, place, keeps, name, open, options }} width={room} />
  );
  return (
    <div ref={ref} className="flex min-h-0 flex-1 flex-col">
      {!(isBeside && isNarrow && on !== undefined) && (
        <Toolbar {...{ place, keeps, found, offers, views, view, onView }} />
      )}
      {width !== null && isBeside && (
        <Beside
          {...{ list, name, isNarrow }}
          beside={(record) => beside(record, isNarrow ? { href: withoutOpen(), name } : null)}
        >
          {(open, room) => empty ?? drawn(room, open)}
        </Beside>
      )}
      {width !== null && !isBeside && (empty ?? drawn(width))}
    </div>
  );
}
