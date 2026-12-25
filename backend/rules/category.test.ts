import { expect, test } from 'vitest';
import { isOver } from './category.ts';

test('only what is done or canceled is over', () => {
  expect((['to-do', 'in-progress', 'done', 'canceled'] as const).filter(isOver)).toEqual(['done', 'canceled']);
});
