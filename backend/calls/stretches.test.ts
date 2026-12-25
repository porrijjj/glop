import { expect, test } from 'vitest';
import { find } from '#calls/find.ts';
import { stretched } from './stretches.ts';

const heading = (key: string, items: readonly number[]) => ({
  key,
  depth: 0,
  count: items.length,
  open: true,
  lines: items.map((item) => ({ item, up: undefined, depth: 0, children: 0, open: true })),
});
const all = [heading('a', [7, 8, 9, 3, 1, 2, 4, 5]), heading('b', [1])];
const keys = (under: string, items: readonly number[]) => items.map((item) => `${under}/${item}`);

const ask = (...stretches: object[]) => {
  const { stretches: asked = [] } = find.takes.parse({ project: 'p', stretches });
  const { lines, moved } = stretched(all, asked, String);
  return { lines: lines.map(({ key, at }) => [key, at]), moved };
};

test('lines on screen are found again after others came above them', () => {
  // 3 was changed just now, so it stands above the others and says nothing about them
  const follow = { at: 0, lines: keys('a', [1, 2, 3, 4]) };
  const lines = [
    ['a/2', 5],
    ['a/4', 6],
    ['b/1', 0],
  ];
  const [first, second] = [
    { under: 'a', from: 1, take: 2, follow },
    { under: 'b', from: 0, take: 9 },
  ];
  expect(ask(first, second)).toEqual({ lines, moved: { a: 4 } });
});

test('the first line on screen jumps to the top, and the others stay where they are', () => {
  const follow = { at: 3, lines: keys('a', [7, 1, 2, 4]) };
  expect(ask({ under: 'a', from: 4, take: 1, follow })).toEqual({ lines: [['a/1', 4]], moved: { a: 0 } });
});

test('nothing moves when all lines on screen are gone, and a heading that is gone has none', () => {
  const follow = { at: 2, lines: keys('a', [10, 11]) };
  expect(ask({ under: 'a', from: 7, take: 9, follow }, { under: 'c', from: 0, take: 9, follow })).toEqual({
    lines: [['a/5', 7]],
    moved: { a: 0 },
  });
});
