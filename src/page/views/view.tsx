/** A tab: its toolbar, and its records in the view it is in. */
import type { ComponentProps, ReactNode } from 'react';
import { NOTHING_INSIDE, readPlace, toAddress, usePlace } from '#page/data/address.ts';
import { Beside } from './beside.tsx';
import { DrawnView } from './drawn-view.tsx';
import { Empty, InPlaceOf, isEmpty } from './empty.tsx';
import { useWidth } from './lay-out.ts';
import { Toolbar } from './toolbar.tsx';
import { useChosen } from './chosen-view.ts';
import type { GivenView } from './view-code.ts';
import { ShapeComing } from './view-coming.tsx';

type Open = NonNullable<GivenView['open']>;

interface Props extends Pick<GivenView, 'list' | 'place' | 'keeps'> {
  tab: ComponentProps<typeof Empty>['tab'];
  offers: ComponentProps<typeof Toolbar>['offers'];
  /** Draws a record beside a view that opens them there. Where there is only room for one of them, it has the way back. No section has such a view. */
  beside?: (record: Open, back: { href: string; name: string } | null) => ReactNode;
}

const NO_OPTIONS = {};

/** From how wide on there is room for a record beside a view. */
const WIDE = 821;

const withoutOpen = () => toAddress({ ...readPlace(location.hash), on: undefined, ...NOTHING_INSIDE });

export function View({ place, keeps, tab, list, offers, beside }: Props) {
  const { found } = list;
  const [width, ref] = useWidth();
  const { on } = usePlace();
  const { views, view, next, isShape, isPale, setView } = useChosen(list, { tab, keeps });
  if (!view || !next) return null;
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
        <Toolbar {...{ place, keeps, found, offers, views, onView }} view={next} />
      )}
      {width !== null && isShape && <ShapeComing view={view} width={width} />}
      {width !== null && !isShape && (
        <div aria-busy={isPale || undefined} className={`contents ${isPale ? 'pale' : ''}`}>
          {isBeside ? (
            <Beside
              {...{ list, name, isNarrow }}
              beside={(record) => beside(record, isNarrow ? { href: withoutOpen(), name } : null)}
            >
              {(open, room) => empty ?? drawn(room, open)}
            </Beside>
          ) : (
            (empty ?? drawn(width))
          )}
        </div>
      )}
    </div>
  );
}
