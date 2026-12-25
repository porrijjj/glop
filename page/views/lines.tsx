/** Every view of records stands on this. It draws only the rows near the screen, and keeps the place when they change. */
import { useVirtualizer, type Virtualizer } from '@tanstack/react-virtual';
import { use, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { PART, useLines, type Group, type Line, type LineAt, type List, type Top } from '#page/data/lines.ts';
import { untilLeft } from '#page/data/memory.ts';
import { RoomContext } from '#page/pieces/room.tsx';
import { follow, layRows, nameRows, stretches, type Row, type Rows } from './rows.ts';

/** A browser draws nothing taller than about 33.5 million pixels of the screen. */
const TALLEST = 30_000_000;

interface Props {
  list: List;
  /** Only what is under this heading, such as in a column. */
  under?: Group['key'];
  /** How many lines stand side by side. */
  across?: number;
  /** Draws a heading. Without it there are none. */
  heading?: (group: Group) => ReactNode;
  /** Draws the lines of a row. One that isn't here yet is undefined. */
  row: (lines: readonly (Line | undefined)[]) => ReactNode;
  /** About how high a heading and a row are, until they have been drawn. */
  heights: { heading: number; row: number };
}

export function Lines({ list, under, across = 1, heading, row: draw, heights }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const headings = Boolean(heading);
  const all = list.found?.groups;
  const rows = useMemo(() => {
    const groups = all?.filter(({ key }) => under === undefined || key === under) ?? [];
    return layRows(groups, across, headings);
  }, [all, under, across, headings]);
  const count = Math.min(rows.count, Math.floor(TALLEST / devicePixelRatio / heights.row));
  const { near, setNear } = useNear(rows, count);
  const lineAt = useLines(list, near);
  const { virtual, above } = useRows({ list, rows, count, across, heights, lineAt, box });

  const drawn = virtual.getVirtualItems();
  const [first, last] = [drawn[0], drawn.at(-1)];
  const part = Math.ceil(PART / across);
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
          return (
            <div key={here[0]?.key ?? key} ref={virtual.measureElement} data-index={index}>
              {lines ? draw(here) : heading?.(group)}
            </div>
          );
        })}
      </div>
      {count < rows.count && <TooMany shown={count * across} groups={rows.groups} />}
    </>
  );
}

function TooMany({ shown, groups }: { shown: number; groups: readonly Group[] }) {
  const all = groups.reduce((sum, { lines }) => sum + lines, 0);
  return (
    <p className="py-3 text-center text-soft">
      The first {shown.toLocaleString('en')} of {all.toLocaleString('en')}. Filter to see the others.
    </p>
  );
}

const linesOf = ({ group, lines }: Row, lineAt: LineAt) =>
  lines ? Array.from({ length: lines.to - lines.from }, (_, i) => lineAt(group, lines.from + i)) : [];

/** The lines that have to be here soon, a part before and after those on the screen. */
function useNear(rows: Rows, count: number) {
  const [span, setNear] = useState({ from: 0, to: 0 });
  const near = useMemo(() => {
    const found: Row[] = [];
    for (let index = span.from; index < Math.min(span.to, count); index += 1) found.push(rows.row(index));
    return stretches(found);
  }, [rows, span, count]);
  return { near, setNear };
}

interface Laid extends Required<Pick<Props, 'list' | 'across' | 'heights'>> {
  rows: Rows;
  count: number;
  lineAt: LineAt;
  box: { readonly current: HTMLElement | null };
}

/** Where each row is, and which are near the screen. */
function useRows({ list, rows, count, across, heights, lineAt, box }: Laid) {
  const id = useId();
  const { tops } = list;
  const room = use(RoomContext);
  const above = useAbove(room, box);

  const getItemKey = useNames(rows, tops.get(id), list);
  // oxlint-disable-next-line react/incompatible-library -- nothing here is made by the React Compiler
  const virtual = useVirtualizer({
    count,
    getItemKey,
    getScrollElement: () => room,
    estimateSize: (index) => (rows.row(index).lines ? heights.row : heights.heading),
    scrollMargin: above,
    overscan: Math.ceil(10 / across),
    anchorTo: room && room.scrollTop > above ? 'end' : 'start', // at the very top, what is new shows
  });

  // A row above the screen that gets another height moves nothing you see. The library's own rule leaves some of them out
  useLayoutEffect(() => {
    virtual.shouldAdjustScrollPositionOnItemSizeChange = ({ end }, _, { scrollOffset }) => end <= (scrollOffset ?? 0);
  }, [virtual]);

  const top = room ? virtual.getVirtualItemForOffset(room.scrollTop)?.index : undefined;
  useLayoutEffect(() => {
    const line = top === undefined || top >= count ? undefined : linesOf(rows.row(top), lineAt)[0];
    if (line) tops.set(id, line);
    else tops.delete(id);
    return () => void tops.delete(id);
  }, [top, count, rows, lineAt, tops, id]);
  useLeft({ list, rows, lineAt, box, virtual });
  return { virtual, above };
}

type Virtual = Virtualizer<HTMLElement, Element>;

/** Comes back to the row that was at the top when the list was left, wherever that is now. */
function useLeft({
  list: { row, tops, found },
  rows,
  lineAt,
  box,
  virtual,
}: Omit<Laid, 'count' | 'across' | 'heights'> & { virtual: Virtual }) {
  const room = use(RoomContext);
  const now = useRef({ rows, lineAt, found });
  useLayoutEffect(() => {
    now.current = { rows, lineAt, found };
  }, [rows, lineAt, found]);

  useLayoutEffect(() => {
    const { current } = box;
    const start = (index: number) => virtual.measurementsCache[index]?.start ?? 0;
    const come = () => {
      const left = row.recall();
      if (!left || !room || !current) return;
      const { found: here, rows: all } = now.current;
      const { under, line } = left;
      const same = here?.lines.find((one) => one.key === line?.key && one.under === under);
      const index = all.indexOf(under, same?.at ?? line?.at);
      if (index !== null) room.scrollTo({ top: topOf(room, current) + start(index) - start(0) + left.above });
      tops.delete('left');
    };
    const leave = () => {
      if (!room || !current) return;
      const { rows: all, lineAt: at } = now.current;
      const below = room.scrollTop - topOf(room, current); // of the top of the list
      const item = virtual.getVirtualItemForOffset(start(0) + below);
      if (item && below > 0 && below < current.offsetHeight) {
        const { group, lines } = all.row(item.index);
        const line = lines ? at(group, lines.from) : undefined;
        const above = start(0) + below - item.start;
        row.remember({ under: group.key, line: line && { key: line.key, at: line.at }, above });
      } else if (all.indexOf(row.recall()?.under ?? '', 0) !== null) row.forget();
    };
    return untilLeft(come, leave);
  }, [room, box, virtual, row, tops]);
}

/** The names of the rows, which follow the line at the top. They change only with a new answer, never while lines arrive. */
function useNames(rows: Rows, top: Top | undefined, { found }: List) {
  const [named, setNamed] = useState(() => ({ rows, found, names: nameRows(rows) }));
  if (named.rows === rows && named.found === found) return named.names.nameOf;
  const names = follow(named.names, rows, top, found?.lines);
  setNamed({ rows, found, names });
  return names.nameOf;
}

const topOf = (room: HTMLElement, box: HTMLElement) =>
  box.getBoundingClientRect().top - room.getBoundingClientRect().top + room.scrollTop;

/** How much there is between the top of what scrolls and this box. It changes with the size of anything around it. */
function useAbove(room: HTMLElement | null, box: Laid['box']) {
  const [above, setAbove] = useState(0);
  useLayoutEffect(() => {
    const { current } = box;
    const measure = () => {
      if (room && current) setAbove(topOf(room, current));
    };
    const sizes = new ResizeObserver(measure);
    for (let one: HTMLElement | null = current; one && one !== room; one = one.parentElement) sizes.observe(one);
    return () => sizes.disconnect();
  }, [room, box]);
  return above;
}
