import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { LASTING } from '#calls/notifications.ts';
import { Notifications } from './notifications.ts';
import { Refused } from './refusal.ts';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const KNOWN = { about: { name: 'Cakes' }, came: () => ({}) };

/** What a page hears that is opened now, in this project. */
const heard = (all: Notifications, project: string) =>
  all.of(project).map(({ what, ended }) => [what, ended?.isFailed, ended?.why]);

test('a page that is opened later hears what goes on in its project or in all, and what came of it', async () => {
  const all = new Notifications();
  const { promise, resolve } = Promise.withResolvers<string>();
  const slow = [
    all.follow({ ...KNOWN, what: 'updateExtension', project: undefined }, () => promise),
    all.follow({ ...KNOWN, what: 'comment', project: 'bakery' }, () => promise),
    all.follow({ ...KNOWN, what: 'open', project: undefined, came: () => null }, () => promise),
  ];
  expect(heard(all, 'bakery')).toEqual([]);
  vi.advanceTimersByTime(LASTING);
  const going = ['updateExtension', 'comment', 'open'].map((what) => [what, undefined, undefined]);
  expect(heard(all, 'bakery')).toEqual(going);
  resolve('done');
  await Promise.all(slow);
  expect(heard(all, 'bakery')).toEqual([
    ['updateExtension', false, undefined],
    ['comment', false, undefined],
  ]);
  expect(heard(all, 'harbor')).toEqual([['updateExtension', false, undefined]]);
});

test('what is over soon is only listed when it failed', async () => {
  const all = new Notifications();
  const adding = { ...KNOWN, what: 'addExtension', project: 'bakery' };
  await all.follow(adding, () => Promise.resolve());
  const failed = all.follow(adding, () => Promise.reject(new Refused('The disk is full.')));
  await expect(failed).rejects.toThrow('The disk is full.');
  vi.advanceTimersByTime(LASTING);
  expect(heard(all, 'bakery')).toEqual([['addExtension', true, 'The disk is full.']]);
});
