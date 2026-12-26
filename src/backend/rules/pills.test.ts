import { expect, test } from 'vitest';
import { looksOf } from './pills.ts';

test('no two groups of pills on one card look the same, and a group keeps what it says itself', () => {
  const others = ['mood', 'era', 'size', 'season', 'place'].map((id) => ({ id, name: id }));
  const groups = [...others, { id: 'tags', name: 'tags', icon: 'tag' as const, color: 'gray' }];
  const ids = groups.map(({ id }) => id);
  const looks = looksOf(groups, [ids]);
  expect(looks.get('tags')).toEqual({ icon: 'tag', color: 'gray' });
  expect(new Set(Array.from(looks.values(), ({ icon }) => icon)).size).toBe(ids.length);
  expect(new Set(Array.from(looks.values(), ({ color }) => color)).size).toBe(ids.length);
});
