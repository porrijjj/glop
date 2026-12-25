import { expect, test } from 'vitest';
import type { Group } from '#page/data/lines.ts';
import { follow, layRows, nameRows, stretches } from './rows.ts';

const group = (key: string, lines: number) => ({ key, lines, count: lines, depth: 0, open: true }) as Group;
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
  const near = stretches(all(2, true).slice(2, 7)).map(({ under, from, to }) => [String(under), from, to]);
  expect(near).toEqual([
    ['a', 2, 5],
    ['b', 0, 2],
  ]);
});

const at = (line: number) => ({ under: 'a', at: line });

test('the row with the line at the top keeps its name when that line moves, and in another width', () => {
  const rows = layRows(groups, 2, true);
  const before = nameRows(rows);

  const pushed = follow(before, rows, at(2), 2); // two came up above it
  expect(pushed.nameOf(3)).toBe(before.nameOf(2));
  expect(pushed.nameOf(0)).toBe(before.nameOf(0));

  const narrow = follow(pushed, layRows(groups, 1, true), at(4));
  expect(narrow.nameOf(5)).toBe(pushed.nameOf(3));
  expect(follow(before, rows, at(2))).toBe(before);
});

test('where a list ends early, only whole lines are counted', () => {
  const rows = layRows(groups, 2, true);
  expect([rows.linesAbove(3), rows.linesAbove(7), rows.linesAbove(rows.count)]).toEqual([4, 7, 8]);
});
