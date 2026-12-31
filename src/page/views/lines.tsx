/** Every view of records stands on this. It draws only the rows near the screen, and keeps the place when they change. */
import { useVirtualizer } from '@tanstack/react-virtual';
import { use, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AT_ONCE,
  movedBetween,
  useLines,
  type Closest,
  type Found,
  type Group,
  type Line,
  type LineAt,
  type List,
  type About,
  type Screen,
  type Stretch,
} from '#page/data/lines.ts';
import { untilLeft } from '#page/data/memory.ts';
import { RoomContext } from '#page/pieces/room.tsx';
import type { Shown } from './facts.tsx';
import { topOf, scrollItself, useGoTo, type Spot, type Virtual } from './go-to.ts';
import { useShown } from './record.tsx';
import { follow, isSplit, layRows, movedSince, nameRows, stretches, topOfScreen, type Row, type Rows } from './rows.ts';

/** A browser draws nothing taller than about 33.5 million pixels of the screen. */
const TALLEST = 30_000_000;

/** The lines side by side in a row. */
export interface Side {
  group: Group;
  /** One that isn't here yet is undefined. */
  lines: readonly (Line | undefined)[];
  /** What the pieces for records need. */
  shown: Shown;
  /** What stands beside events. */
  about: About;
  /** Which row of all it is, from 0. */
  at: number;
  /** Whether nothing of its group comes after it. */
  isLast: boolean;
}

interface Props {
  list: List;
  /** Only what is under this heading, such as in a column. */
  under?: Group['key'];
  /** How many lines stand side by side. */
  across?: number;
  /** Draws a heading. Without it there are none, as in a tab that nothing splits. */
  heading?: (group: Group, at: number, shown: Shown) => ReactNode;
  row: (side: Side) => ReactNode;
  /** About how high a heading and a row are, until they have been drawn. */
  heights: { heading: number; row: number };
  /** What has to be seen. Another one scrolls there, unless it is on the screen already. */
  spot?: Spot | 'top' | null;
}

export function Lines({ list, under, across = 1, heading, row: draw, heights, spot = null }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const all = list.found?.groups;
  const headings = Boolean(heading) && isSplit(all ?? []);
  const rows = useMemo(() => {
    const groups = all?.filter(({ key }) => under === undefined || key === under) ?? [];
    return layRows(groups, across, headings);
  }, [all, under, across, headings]);
  const count = Math.min(rows.count, Math.floor(TALLEST / devicePixelRatio / heights.row));
  const part = Math.ceil(AT_ONCE / across);
  const { near, setNear } = useNear(rows, count, part);
  const { lineAt, closest, names, about } = useLines(list.found, near);
  const shown = useShown()(names);
  const { virtual, above } = useRows({ list, under, rows, count, across, heights, lineAt, closest, box });
  const isHere = (index: number) => !linesOf(rows.row(index), lineAt).includes(undefined);
  useGoTo({ spot, rows, virtual, isHere, box });

  const drawn = virtual.getVirtualItems();
  const [first, last] = [drawn[0], drawn.at(-1)];
  const from = Math.max(0, Math.floor((first?.index ?? 0) / part) - 1) * part;
  const to = (Math.floor((last?.index ?? 0) / part) + 2) * part;
  useLayoutEffect(() => setNear({ from, to }), [setNear, from, to]);

  return (
    <>
      <div
        ref={box}
        style={{
          paddingTop: first ? first.start - above : 0,
          paddingBottom: virtual.getTotalSize() - (last ? last.end - above : 0),
        }}
      >
        {drawn.map(({ key, index }) => {
          const { group, lines } = rows.row(index);
          const here = linesOf({ group, lines }, lineAt);
          // What isn't here yet keeps about the room it will need, so the rows on the screen hardly move when it comes
          const room = here.includes(undefined) ? { minHeight: heights.row } : {};
          return (
            <div key={here[0]?.key ?? key} ref={virtual.measureElement} data-index={index} style={room}>
              {lines
                ? draw({ group, lines: here, shown, about, at: index, isLast: lines.to === group.lines })
                : heading?.(group, index, shown)}
            </div>
          );
        })}
      </div>
      {count < rows.count && <TooMany shown={rows.linesAbove(count)} all={rows.linesAbove(rows.count)} />}
    </>
  );
}

const TooMany = ({ shown, all }: { shown: number; all: number }) => (
  <p className="py-3 text-center text-soft">
    Showing {shown.toLocaleString()} of {all.toLocaleString()}. Filter to see more.
  </p>
);

const linesOf = ({ group, lines }: Row, lineAt: LineAt) =>
  lines ? Array.from({ length: lines.to - lines.from }, (_, i) => lineAt(group.key, lines.from + i)) : [];

/** The rows that have to be here soon, a part before and after those on the screen. A part always has the same rows. */
function useNear(rows: Rows, count: number, part: number) {
  const [span, setNear] = useState({ from: 0, to: 0 });
  const near = useMemo(() => {
    const parts: Stretch[][] = [];
    for (let from = span.from; from < Math.min(span.to, count); from += part) {
      const length = Math.min(part, count - from);
      parts.push(stretches(Array.from({ length }, (_, i) => rows.row(from + i))));
    }
    return parts;
  }, [rows, span, count, part]);
  return { near, setNear };
}

interface Laid extends Required<Pick<Props, 'list' | 'across' | 'heights'>> {
  under: Group['key'] | undefined;
  rows: Rows;
  count: number;
  lineAt: LineAt;
  closest: Closest;
  box: { readonly current: HTMLElement | null };
}

/** Where each row is, and which are near the screen. */
function useRows({ list, under, rows, count, across, heights, lineAt, closest, box }: Laid) {
  const id = useId();
  const { screens, found } = list;
  const room = use(RoomContext);
  const above = useAbove(room, box);
  const atTop = !room || room.scrollTop <= above;

  const [initialMeasurementsCache] = useState(() => asMeasured(list.heights.recall(under)));
  const getItemKey = useNames(rows, screens.get(id)?.top ?? null, found);
  // oxlint-disable-next-line react/incompatible-library -- nothing here is made by the React Compiler
  const virtual = useVirtualizer({
    count,
    getItemKey,
    initialMeasurementsCache,
    getScrollElement: () => room,
    scrollToFn: scrollItself,
    estimateSize: (index) => (rows.row(index).lines ? heights.row : heights.heading),
    scrollMargin: above,
    overscan: Math.ceil(10 / across),
    anchorTo: atTop ? 'start' : 'end', // at the very top, what is new shows
  });

  // A row above the screen that gets another height moves nothing you see. The library's own rule leaves some of them out
  useLayoutEffect(() => {
    virtual.shouldAdjustScrollPositionOnItemSizeChange = ({ end }, _, { scrollOffset }) => end <= (scrollOffset ?? 0);
  }, [virtual]);

  const drawn = virtual.getVirtualItems().filter(({ index }) => index < count);
  const top = room && !atTop ? virtual.getVirtualItemForOffset(room.scrollTop)?.index : undefined;
  useLayoutEffect(() => {
    if (!found) return;
    const rowsFrom = (start: number) => drawn.flatMap(({ index }) => (index < start ? [] : rows.row(index)));
    screens.set(id, {
      from: found,
      drawn: stretches(rowsFrom(0)),
      top: top === undefined ? null : topOfScreen(rowsFrom(top), lineAt, closest),
    });
  });
  useLayoutEffect(() => () => void screens.delete(id), [screens, id]);
  useLeft({ list, under, rows, lineAt, closest, box, virtual });
  return { virtual, above };
}

/** The way the library takes heights along. It reads only the names and the heights. */
const asMeasured = (heights: Readonly<Record<string, number>> = {}) =>
  Object.entries(heights).map(([key, size], index) => ({ key, index, size, start: 0, end: size, lane: 0 }));

/** By the names that the rows have in a list that is new. */
const heightsOf = (virtual: Virtual, rows: Rows) =>
  Object.fromEntries(virtual.takeSnapshot().map(({ index, size }) => [nameRows(rows).nameOf(index), size]));

/** Comes back to where the list was left, wherever that is now, also when what stands there wasn't here yet. */
function useLeft({
  list: { row, heights, found },
  under: column,
  rows,
  lineAt,
  closest,
  box,
  virtual,
}: Omit<Laid, 'count' | 'across' | 'heights'> & { virtual: Virtual }) {
  const room = use(RoomContext);
  const now = useRef({ rows, lineAt, closest, found });
  useLayoutEffect(() => {
    now.current = { rows, lineAt, closest, found };
  }, [rows, lineAt, closest, found]);

  useLayoutEffect(() => {
    const { current } = box;
    const start = (index: number) => virtual.measurementsCache[index]?.start ?? 0;
    const come = () => {
      const left = row.recall(column);
      if (!left || !room || !current) return;
      const { found: here, rows: all } = now.current;
      const { under, line } = left;
      const index = all.indexOf(under, line && line.at + movedSince(left, here?.lines ?? []));
      if (index === null) return;
      room.scrollTo({ top: topOf(room, current) + start(index) - start(0) + left.above });
      // Rows above are only about right until they are drawn, and move nothing once it knows where this is
      virtual.scrollOffset = room.scrollTop;
    };
    const leave = () => {
      if (!room || !current) return;
      const { rows: all, lineAt: at, closest: near } = now.current;
      heights.remember(heightsOf(virtual, all), column);
      const below = room.scrollTop - topOf(room, current); // of the top of the list
      const item = virtual.getVirtualItemForOffset(start(0) + below);
      if (item && below > 0 && below < current.offsetHeight) {
        const last = virtual.getVirtualItemForOffset(start(0) + below + room.clientHeight) ?? item;
        const seen = Array.from({ length: last.index - item.index + 1 }, (_, i) => all.row(item.index + i));
        const top = topOfScreen(seen, at, near);
        const above = start(0) + below - item.start;
        const line = top ? { at: top.at, follow: top.follow } : undefined;
        row.remember(column, { under: all.row(item.index).group.key, line, above });
      } else if (all.indexOf(row.recall(column)?.under ?? '', 0) !== null) row.remember(column);
    };
    return untilLeft(come, leave);
  }, [room, box, virtual, row, heights, column]);
}

/** The names of the rows, which follow the line at the top. They change only with a new answer, never while lines arrive. */
function useNames(rows: Rows, top: Screen['top'], found: Found | undefined) {
  const [named, setNamed] = useState(() => ({ rows, found, names: nameRows(rows) }));
  if (named.rows === rows && named.found === found) return named.names.nameOf;
  const by = top && named.found && found ? movedBetween(named.found, found, top.under) : 0;
  const names = follow(named.names, rows, top, by);
  setNamed({ rows, found, names });
  return names.nameOf;
}

/** How much there is between the top of what scrolls and this box. It changes with the size of anything around it. */
function useAbove(room: HTMLElement | null, box: Laid['box']) {
  const [above, setAbove] = useState(0);
  useLayoutEffect(() => {
    const { current } = box;
    const measure = () => {
      if (room && current) setAbove(topOf(room, current));
    };
    measure(); // before any row has its height, or those below the edge would count as above it and move the page
    const sizes = new ResizeObserver(measure);
    for (let one: HTMLElement | null = current; one && one !== room; one = one.parentElement) sizes.observe(one);
    return () => sizes.disconnect();
  }, [room, box]);
  return above;
}
