/** Which row of the screen holds what. A row is a heading or the lines side by side in it. */
import type { Group, Line, Top } from '#page/data/lines.ts';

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
}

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
  return { groups, across, count, row, indexOf };
}

/** The lines in these rows, joined under each heading. */
export function stretches(rows: readonly Row[]) {
  const all: { group: Group; from: number; to: number }[] = [];
  for (const { group, lines } of rows) {
    if (!lines) continue;
    const last = all.at(-1);
    if (last?.group === group) last.to = lines.to;
    else all.push({ group, ...lines });
  }
  return all;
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

/** The names after a change. They are the same ones while nothing moved, because new ones lay out the whole list again. */
export function follow(names: Names, rows: Rows, top: Top | undefined, lines: readonly Line[] = []): Names {
  const now = top && lines.find(({ key, under }) => key === top.key && under === top.under);
  const by = now ? Math.floor(now.at / rows.across) - Math.floor(top.at / names.rows.across) : 0;
  if (by === 0 && rows === names.rows) return names;
  const moved = new Map(names.moved);
  if (now) moved.set(now.under, by + (moved.get(now.under) ?? 0));
  return nameRows(rows, moved);
}
