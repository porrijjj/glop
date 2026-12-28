import { expect, test } from 'vitest';
import { categoryOfAll, isOver } from './category.ts';

test('only what is done or canceled is over', () => {
  expect((['to-do', 'in-progress', 'done', 'canceled'] as const).filter(isOver)).toEqual(['done', 'canceled']);
});

test.each([
  [[], undefined],
  [['to-do', 'to-do'], 'to-do'],
  [['to-do', 'canceled'], 'to-do'],
  [['to-do', 'done'], 'in-progress'],
  [['done', 'in-progress'], 'in-progress'],
  [['done', 'canceled'], 'done'],
  [['canceled'], 'done'],
] as const)('all work that is %j together is %s', (work, together) => {
  expect(categoryOfAll(work)).toBe(together);
});
