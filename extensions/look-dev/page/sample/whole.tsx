/** A whole view with some records in it. All in it works, but no record opens, since there is nothing to open. */
import { useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Beside,
  choices,
  DrawnView,
  type Listed,
  memory,
  Toolbar,
  useMemory,
  useWidth,
  View,
} from '#page/for-pieces.ts';
import { Details } from './details.tsx';
import { filtersOf, findIn, keyOf, listed, PROJECT, type Start } from './lists.ts';
import { names } from './records.ts';
import { view as viewOf } from './setup.ts';

export interface Has extends Start {
  /** Those it has at first, although the tab starts without any. */
  filters?: Readonly<Record<string, readonly string[]>>;
  words?: string;
  /** The keys of the groups that are closed at first. */
  closed?: readonly string[];
}

const KEPT = [memory.search, memory.filters, memory.folds, memory.group, memory.order, memory.view];

/** What somebody chooses in a view is kept where the page keeps it for any tab, and is gone with this one. */
function useListed(place: string, start: Has): Listed {
  const [words = ''] = useMemory(memory.search, place);
  const [picks] = useMemory(memory.filters, place);
  const [folds] = useMemory(memory.folds, place);
  const [group] = useMemory(memory.group, place);
  const [order] = useMemory(memory.order, place);
  const [view = start.view] = useMemory(memory.view, place);
  const [screens] = useState<Listed['screens']>(() => new Map());
  useLayoutEffect(() => {
    if (start.filters) memory.filters.remember(PROJECT, place, { filters: filtersOf(start.filters), not: {} });
    if (start.words !== undefined) memory.search.remember(PROJECT, place, start.words);
    if (start.closed) {
      const closed = start.closed.map((one) => ({ key: keyOf(one), open: false }));
      memory.folds.remember(PROJECT, place, closed);
    }
    return () => {
      for (const one of KEPT) one.forget(PROJECT, place);
      memory.listWidth.forget(PROJECT, '');
    };
  }, [place, start]);
  return useMemo(
    () => listed(findIn({ ...start, view }, { words, picks, folds: folds ?? [], group, order }), screens),
    [start, view, words, picks, folds, group, order, screens],
  );
}

interface Props {
  /** What it shows, for a screen reader. No two on a tab have the same. */
  name: string;
  start: Has;
  /** It is lower than what is in it, so something in it scrolls. */
  scrolls?: boolean;
}

const NONE = {};

const Box = ({ scrolls = false, children }: { scrolls?: boolean | undefined; children: ReactNode }) => (
  <div className={`whole ${scrolls ? 'scrolls' : ''}`}>{children}</div>
);

/** Only the records, without a toolbar. */
export function Whole({ name, start, scrolls }: Props) {
  const place = `look-dev/${name}`;
  const list = useListed(place, start);
  const [width, ref] = useWidth();
  const given = { list, place, name, keeps: place, options: NONE, open: undefined };
  return (
    <Box scrolls={scrolls}>
      <div ref={ref} className="as-high">
        {width !== null && <DrawnView {...given} view={viewOf(start.view)} width={width} />}
      </div>
    </Box>
  );
}

/** From how wide on a record stands beside its list. */
const WIDE = 821;

/** The list with the first record beside it, as in a tab. */
export function WithRecord({ name, start }: Props) {
  const place = `look-dev/${name}`;
  const list = useListed(place, start);
  const [width, ref] = useWidth();
  const given = { list, place, name, keeps: place, options: NONE };
  return (
    <Box>
      <div ref={ref} className="as-high">
        {width !== null && (
          <Beside list={list} name={name} isNarrow={width < WIDE} beside={(record) => <Details of={record} />}>
            {(open, room) => <DrawnView {...given} view={viewOf('list')} open={open} width={room} />}
          </Beside>
        )}
      </div>
    </Box>
  );
}

const OFFERS = choices.gives.parse({
  version: '1',
  filters: ['status', 'stage', 'asset-type', 'tags'],
  groups: ['status', 'stage', 'asset-type', 'tags'],
  sorts: ['name', 'status', 'at'],
  choices: {
    status: ['to-do', 'in-progress', 'in-review', 'needs-changes', 'done'],
    stage: ['sketch', 'build', 'paint'],
    'asset-type': ['still', 'moving'],
    tags: ['metal', 'handheld'],
  },
  more: {},
  abouts: {},
  names,
});
interface TabProps extends Props {
  /** Those it can be switched to. */
  views: readonly string[];
}

/** A tab as it is, with its toolbar. */
export function Tab({ name, start, views }: TabProps) {
  const place = `look-dev/${name}`;
  const list = useListed(place, start);
  const tab = { id: name, name: 'Assets', views: [...views], first: start.view, filtered: false };
  return (
    <Box>
      <View {...{ place, tab, list }} keeps={place} offers={OFFERS} />
    </Box>
  );
}

/** Only the toolbar of one. */
export function Tools({ name, start, views }: TabProps) {
  const place = `look-dev/${name}`;
  const { found } = useListed(place, start);
  const [view = start.view, onView] = useMemory(memory.view, place);
  return (
    <Box>
      <div className="toolbar-alone">
        <Toolbar
          {...{ place, found, onView }}
          keeps={place}
          offers={OFFERS}
          views={views.map(viewOf)}
          view={viewOf(view)}
        />
      </div>
    </Box>
  );
}
