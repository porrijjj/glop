import { expect, test } from 'vitest';
import { askedAbout } from './asked.ts';
import { takenIn } from './taken-in.ts';

// When something is meant to change, `npx vitest run scripts/cache --update` writes the new answers. Look at each that differs
test('the cache says of every record and event what it should: first', async () => {
  const { text, isSettled } = await takenIn('first');
  expect(isSettled).toBe(true);
  await expect(text).toMatchFileSnapshot('answers/first.jsonl');
}, 30_000);

test('every answer about it is as its definition says: first', async () => {
  const { answers, read, wrong } = await askedAbout('first');
  expect(wrong).toEqual([]);
  expect(read).toStrictEqual(answers);
}, 30_000);
