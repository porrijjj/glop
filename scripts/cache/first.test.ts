import { expect, test } from 'vitest';
import { askedAbout } from './asked.ts';
import { bothOf } from './same.ts';

test('the cache says the same as the old version: first', () => {
  const { old, now } = bothOf('first');
  expect(old.events.length).toBeGreaterThan(100);
  expect(now).toMatchObject(old);
}, 30_000);

test('every answer about it is as its definition says: first', async () => {
  const { answers, read, wrong } = await askedAbout('first');
  expect(wrong).toEqual([]);
  expect(read).toStrictEqual(answers);
}, 30_000);
