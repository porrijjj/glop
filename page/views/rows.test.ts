import { expect, test } from 'vitest';
import type { Group, Line } from '#page/data/lines.ts';
import { follow, layRows, nameRows, stretches } from './rows.ts';

const group = (key: string, lines: number) => ({ key, lines, count: lines, depth: 0, open: true }) as Group;
const line = (key: string, at: number) => ({ key, under: 'a', at }) as Line;
const groups = [group('a', 5), group('empty', 0), group('b', 3)];

const all = (across: number, headings: boolean) => {
  const { count, row } = layRows(groups, across, headings);
  return Array.from({ length: count }, (_, i) => row(i));
};
const said = (across: number, headings: boolean) =>
  all(across, headings).map(({ group: { key }, lines }) => (lines ? `${key} ${lines.from}-${lines.to}` : key));

test('every heading and every line has its row, in order', () => {
  expect(said(2, true)).toEqual(['a', 'a 0-2', 'a 2-4', 'a 4-5', 'empty', 'b', 'b 0-2', 'b 2-3']);
  expect(said(4, false)).toEqual(['a 0-4', 'a 4-5', 'b 0-3']);
});

test('a line and a heading are found in their row, unless they are gone', () => {
  const { indexOf } = layRows(groups, 2, true);
  expect([indexOf('a'), indexOf('a', 3), indexOf('b', 2)]).toEqual([0, 2, 7]);
  expect([indexOf('gone', 0), indexOf('a', 5)]).toEqual([null, null]);
});

test('rows that follow each other are asked for as one stretch', () => {
  const near = stretches(all(2, true).slice(2, 7)).map(({ group: { key }, from, to }) => [key, from, to]);
  expect(near).toEqual([
    ['a', 2, 5],
    ['b', 0, 2],
  ]);
});

test('the row with the line at the top keeps its name wherever that line is now', () => {
  const rows = layRows(groups, 2, true);
  const before = nameRows(rows);

  const pushed = follow(before, rows, line('x', 2), [line('y', 2), line('x', 4)]); // another came up above it
  expect(pushed.nameOf(3)).toBe(before.nameOf(2));
  expect(pushed.nameOf(0)).toBe(before.nameOf(0));

  const wider = layRows(groups, 1, true);
  const back = follow(pushed, wider, line('x', 4), [line('x', 1)]);
  expect(back.nameOf(2)).toBe(before.nameOf(2));
  expect(follow(back, wider, line('x', 1), [line('x', 1)])).toBe(back);
});
