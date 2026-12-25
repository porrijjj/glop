import { expect, test } from 'vitest';
import { inOrder, placed } from './entries.ts';

const own = ['list', 'grid', 'board'].map((id) => ({ id }));

test.each([
  [
    'right beside the one it names',
    { 'a/one': { after: 'list' }, 'a/two': { before: 'board' } },
    'list a/one grid a/two board',
  ],
  [
    'behind those that went there already',
    { 'b/one': { after: 'list' }, 'a/one': { after: 'list' } },
    'list a/one b/one grid board',
  ],
  [
    'beside another one of an extension',
    { 'a/one': { before: 'b/one' }, 'b/one': { after: 'list' } },
    'list a/one b/one grid board',
  ],
  [
    'at the end when it names none, or one that is not here',
    { 'b/one': {}, 'a/one': { after: 'c/one' } },
    'list grid board a/one b/one',
  ],
  [
    'in a circle, with the first of it at the end',
    { 'a/one': { after: 'c/one' }, 'b/one': { after: 'c/one' }, 'c/one': { after: 'b/one' } },
    'list grid board b/one c/one a/one',
  ],
])('what extensions bring stands %s, on every computer', (_, all, order) => {
  const others = Object.entries(all).map(([id, where]) => Object.assign(where, { id }));
  for (const installed of [others, others.toReversed()])
    expect(
      placed(inOrder(own, installed))
        .map(({ id }) => id)
        .join(' '),
    ).toBe(order);
});
