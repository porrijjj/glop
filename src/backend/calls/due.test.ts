import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { newProject, put, remove } from './sample.ts';
import { Due } from './due.ts';

const own = { root: '', due: new Due() };
const isDue = (isOther = false) => own.due.isNow(() => isOther);
const look = () => {
  own.due.end(own.due.begin(), true);
};

beforeEach(() => {
  own.root = newProject();
  own.due = new Due();
  vi.useFakeTimers({ toFake: ['performance'] });
});
afterEach(() => {
  own.due.quiet();
  vi.useRealTimers();
  remove(own.root);
});

test('it is time to look once the system says so, and otherwise only after a minute', async () => {
  own.due.hear(own.root);
  look();
  vi.advanceTimersByTime(50_000);
  expect(isDue()).toBe(false);
  put(own.root, '.glopper/cache.txt', 'ours');
  await new Promise((resolve) => {
    setTimeout(resolve, 100);
  });
  vi.advanceTimersByTime(1000);
  expect(isDue()).toBe(false);
  put(own.root, 'art/cup.txt', 'theirs');
  await expect.poll(() => (vi.advanceTimersByTime(20), isDue())).toBe(true);
  look();
  vi.advanceTimersByTime(59_000);
  expect(isDue()).toBe(false);
  vi.advanceTimersByTime(1000);
  expect(isDue()).toBe(true);
});

test('what lies outside of the project is asked for every two seconds', () => {
  own.due.hear(own.root);
  look();
  expect([isDue(true), isDue(true)]).toEqual([true, false]);
  vi.advanceTimersByTime(2000);
  expect(isDue(true)).toBe(true);
});

test('where the system says nothing, it is time every two seconds, until it does again', () => {
  const later = `${own.root}/later`;
  own.due.hear(later);
  look();
  vi.advanceTimersByTime(2000);
  expect(isDue()).toBe(true);
  put(later, 'a.txt', 'back');
  vi.advanceTimersByTime(60_000);
  own.due.hear(later);
  look();
  vi.advanceTimersByTime(50_000);
  expect(isDue()).toBe(false);
});
