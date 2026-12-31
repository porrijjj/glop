import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { isInMemory } from '#backend/files/sample-files.ts';
import { Project } from '#backend/cache/project.ts';
import { INSTALLED } from '#backend/cache/sample-extension.ts';
import { newProject, put, remove } from './sample.ts';
import { storageOf } from '#backend/storage/storage-of.ts';
import { Due } from './due.ts';
import { Hearing } from './hearing.ts';
import { looksOf } from './sample-looks.ts';

const own = { root: '', due: new Due() };
const next = (isOther = false) => own.due.next(() => isOther);
const hear = async (folder: string) => {
  const hearing = new Hearing(storageOf(folder));
  own.due.hear(() => hearing);
  await hearing.begun;
};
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

test('where the system names what changed is looked at first, and everything when that was not enough or after a minute', async () => {
  await hear(own.root);
  look();
  vi.advanceTimersByTime(50_000);
  expect(next()).toBeUndefined();
  put(own.root, '.glopper/cache.txt', 'ours');
  await new Promise((resolve) => {
    setTimeout(resolve, 100);
  });
  vi.advanceTimersByTime(1000);
  expect(next()).toBeUndefined();
  put(own.root, 'art/cup.txt', 'theirs');
  await expect.poll(() => (vi.advanceTimersByTime(20), next())).toBe('some');
  expect((await own.due.some((names) => Promise.resolve(names)))?.get('art/cup.txt')).toBe(true);
  expect(next()).toBeUndefined();
  own.due.missed();
  vi.advanceTimersByTime(3000);
  expect(next()).toBe('all');
  look();
  vi.advanceTimersByTime(59_000);
  expect(next()).toBeUndefined();
  vi.advanceTimersByTime(1000);
  expect(next()).toBe('all');
});

test('what lies outside of the project is asked for every two seconds', async () => {
  await hear(own.root);
  look();
  expect([next(true), next(true)]).toEqual(['all', undefined]);
  vi.advanceTimersByTime(2000);
  expect(next(true)).toBe('all');
});

test.skipIf(isInMemory)(
  'where the system says nothing, it is time every two seconds, until it does again',
  async () => {
    const later = `${own.root}/later`;
    await hear(later);
    look();
    vi.advanceTimersByTime(2000);
    expect(next()).toBe('all');
    put(later, 'a.txt', 'back');
    vi.advanceTimersByTime(60_000);
    await hear(later);
    look();
    vi.advanceTimersByTime(50_000);
    expect(next()).toBeUndefined();
  },
);

test('whoever asks while somebody looks at everything never makes another look necessary', async () => {
  const project = new Project('bakery', own.root, INSTALLED);
  const looks = looksOf();
  vi.spyOn(looks.lookers, 'untilNow').mockResolvedValue(0);
  await hear(own.root);
  const began = own.due.begin();
  expect(await looks.named({ project, folder: own.root }, own.due)).toBeUndefined();
  own.due.end(began, true);
  expect(own.due.isUnsure).toBe(false);
  project.close();
});
