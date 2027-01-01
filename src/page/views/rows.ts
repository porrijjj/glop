/** Which row of the screen holds what. A row is a heading or the lines side by side in it. */
import type { Left } from '#page/data/list-left.ts';
import type { Closest, Group, Line, LineAt, Screen, Stretch } from '#page/data/lines.ts';

/** How many lines `find` follows. */
const MOST = 200;

export interface Row {
  group: Group;
  /** The lines it holds, up to but without `to`. A heading has none. */
  lines: { from: number; to: number } | null;
}

export interface Rows {
  groups: readonly Group[];
  across: number;
  count: number;
  row: (index: number) => Row;
  /** Which row holds this line, or the heading. None when that is folded or gone. */
  indexOf: (under: string, line?: number) => number | null;
  /** How many lines are in the rows above this one. */
  linesAbove: (index: number) => number;
}

/** Whether there is anything to head. When nothing splits the records, they are one group without a value. */
export const isSplit = (groups: readonly Group[]) => groups.some(({ value }) => value !== undefined);

export function layRows(groups: readonly Group[], across: number, headings: boolean): Rows {
  const starts: number[] = []; // the first row of each group
  let count = 0;
  for (const group of groups) {
    starts.push(count);
    count += Number(headings) + Math.ceil(group.lines / across);
  }

  const row = (index: number): Row => {
    let low = 0;
    let high = groups.length - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if ((starts[middle] ?? count) <= index) low = middle;
      else high = middle - 1;
    }
    const group = groups[low];
    const start = starts[low];
    if (!group || start === undefined || index < 0 || index >= count) throw new RangeError(`There is no row ${index}`);
    if (headings && index === start) return { group, lines: null };
    const from = (index - start - Number(headings)) * across;
    return { group, lines: { from, to: Math.min(from + across, group.lines) } };
  };
  const indexOf = (under: string, line?: number) => {
    const at = groups.findIndex(({ key }) => key === under);
    const [group, start] = [groups[at], starts[at]];
    if (!group || start === undefined) return null;
    if (line === undefined) return headings ? start : null;
    return line < group.lines ? start + Number(headings) + Math.floor(line / across) : null;
  };
  const linesAbove = (index: number) => {
    const { group, lines } = index < count ? row(index) : {};
    const before = groups.slice(0, group ? groups.indexOf(group) : groups.length);
    return before.reduce((sum, one) => sum + one.lines, lines?.from ?? 0);
  };
  return { groups, across, count, row, indexOf, linesAbove };
}

/** One that isn't here yet is undefined. */
export const linesOf = ({ group, lines }: Row, lineAt: LineAt) =>
  lines ? Array.from({ length: lines.to - lines.from }, (_, i) => lineAt(group.key, lines.from + i)) : [];

/** The lines in these rows, joined under each heading. */
export function stretches(rows: readonly Row[]) {
  const all: Stretch[] = [];
  for (const { group, lines } of rows) {
    if (!lines) continue;
    const last = all.at(-1);
    if (last?.under === group.key) last.to = lines.to;
    else all.push({ under: group.key, ...lines });
  }
  return all;
}

/**
 * The line at the top of the screen, given the rows from there on, and what the screen follows: the first lines on it that are
 * here. While there are none, it follows as many of the closest ones, since most changes are far above both.
 */
export function topOfScreen([first, ...rest]: readonly Row[], lineAt: LineAt, closest: Closest): Screen['top'] {
  if (!first?.lines) return null;
  const { key: under } = first.group;
  const { from: at } = first.lines;
  const to = rest.findLast(({ group }) => group === first.group)?.lines?.to ?? first.lines.to;
  const keysFrom = (start: number, end: number) => {
    const lines = [];
    for (let line = lineAt(under, start); line && line.at < end; line = lineAt(under, line.at + 1))
      lines.push(line.key);
    return { at: start, lines: lines.slice(0, MOST) };
  };

  for (let line = at; line < to; line += 1) if (lineAt(under, line)) return { under, at, follow: keysFrom(line, to) };
  const near = closest(under, at);
  if (near === undefined) return { under, at, follow: null };
  let start = near;
  while (near - start < to - at - 1 && lineAt(under, start - 1)) start -= 1;
  return { under, at, follow: keysFrom(start, start + to - at) };
}

/** By how many lines most of those moved that a list followed when it was left. None that jumped elsewhere counts. */
export function movedSince({ under, line }: Left, lines: readonly Line[]): number {
  const { at = 0, lines: keys = [] } = line?.follow ?? {};
  const known = lines.filter((one) => one.under === under && keys.includes(one.key));
  const moved = known.map((one) => one.at - at - keys.indexOf(one.key)).toSorted((a, b) => a - b);
  return moved[Math.floor(moved.length / 2)] ?? 0;
}

/**
 * What each row is called, which is how the place on the screen is kept: the number of the row under its heading, counted
 * so that the row with the line at the top keeps its name wherever that line is now.
 */
export interface Names {
  rows: Rows;
  /** By how many rows the names under a heading have moved. */
  moved: ReadonlyMap<string, number>;
  nameOf: (index: number) => string;
}

export const nameRows = (rows: Rows, moved: Names['moved'] = new Map()): Names => ({
  rows,
  moved,
  nameOf: (index) => {
    const { group, lines } = rows.row(index);
    return lines ? `${group.key} ${lines.from / rows.across - (moved.get(group.key) ?? 0)}` : `heading ${group.key}`;
  },
});

/**
 * The names after a change, or in another width, so the row with the line at the top of the screen keeps its name. `at` is
 * where that line was and `by` how far it has moved since. They are the same names while nothing moved, because new ones
 * lay out the whole list again.
 */
export function follow(names: Names, rows: Rows, top: { under: string; at: number } | null, by = 0): Names {
  const shift = top ? Math.floor((top.at + by) / rows.across) - Math.floor(top.at / names.rows.across) : 0;
  if (shift === 0) return rows === names.rows ? names : nameRows(rows, names.moved);
  const { under = '' } = top ?? {};
  return nameRows(rows, new Map(names.moved).set(under, shift + (names.moved.get(under) ?? 0)));
}
