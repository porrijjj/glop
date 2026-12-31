import { afterAll, expect, onTestFinished, test, vi } from 'vitest';
import { isInMemory } from '#backend/files/sample-files.ts';
import { Database } from '#backend/cache/database.ts';
import type { Now } from '#backend/cache/now.ts';
import type { Change } from '#backend/files/change.ts';
import { busyDisk } from '#backend/files/sample-disk.ts';
import { changeAlone } from '#backend/files/sample-change.ts';
import { rename, taskNamed } from '#backend/files/sample.ts';
import { pause } from './patience.ts';
import { bakery } from './sample.ts';

const { root, here, end } = bakery();
afterAll(end);
const add = (name: string) => (all: Change) => all.record(taskNamed(name), { what: 'created', to: 'to-do' });
const names = ({ db }: Now) => db.all<[string]>("select name from items where kind <> 'activity'").flat();

/** Keeps the cache busy like another program that takes in a large project. Gives how to stop. */
function busy(): () => void {
  const db = new Database(`${root}/.glopper/cache.db`);
  const steps = db.changing(function* rest() {
    yield;
    yield;
  });
  steps.next();
  return () => {
    db.close(); // which takes back what it began
  };
}

test('a change waits for another program before it is saved, and is never saved twice after that', async () => {
  await here.look('bakery');
  await changeAlone(root, add('Milk'));
  setTimeout(busy(), 300);
  const tried: string[] = [];
  const after = await here.change('bakery', (now, all) => {
    tried.push(...names(now).filter((name) => name === 'Milk'));
    add('Yeast')(all);
    setTimeout(busy(), 300); // right after it was saved
    return names;
  });
  expect(tried).toEqual(['Milk']);
  expect(after.filter((name) => name === 'Yeast')).toHaveLength(1);
});

test('a change that can not even get in line is only refused, and Glopper goes on', async () => {
  const ends = vi.fn<() => void>();
  process.on('unhandledRejection', ends);
  onTestFinished(() => {
    process.off('unhandledRejection', ends);
  });
  await expect(here.change('nobody', () => names)).rejects.toThrow('Unknown project nobody');
  await expect(here.change('nobody', Promise.reject(new Error('Not read')))).rejects.toThrow('Unknown project nobody');
  await new Promise(setImmediate); // by then the system has said it
  expect(ends).not.toHaveBeenCalled();
});

/** Adds one with this name, and gives the names there were before. */
const adding = (name: string) => (now: Now, all: Change) => {
  const before = names(now);
  add(name)(all);
  return () => before;
};
test.skipIf(isInMemory)(
  'while the disk takes long, everything else goes on, and nobody sees what is not saved yet',
  async () => {
    await here.look('bakery');
    const disk = busyDisk();
    try {
      const [rye, oats] = [here.change('bakery', adding('Rye')), here.change('bakery', adding('Oats'))];
      await vi.waitFor(() => {
        expect(disk.waiting()).toBe(1);
      });
      await here.look('bakery');
      expect(await here.ask('bakery', names)).not.toContain('Rye');
      disk.letGo();
      await rye;
      expect(await oats).toContain('Rye');
      expect(await here.ask('bakery', names)).toContain('Oats');
    } finally {
      disk.letGo();
    }
  },
);

const full = () => {
  throw new Error('disk is full');
};
test('a change waits for what it goes by that is not in the project', async () => {
  let newest = 'Ann';
  const beside = async () => {
    await pause(100);
    newest = 'Anna';
  };
  const known = await here.change(
    'bakery',
    () =>
      (
        (name) => () =>
          name
      )(newest),
    beside,
  );
  expect(known).toBe('Anna');
});

test('what is saved is never said to have failed, whatever goes wrong after that', async () => {
  const saving = here.change('bakery', (_, all) => {
    add('Salt')(all);
    return full;
  });
  await expect(saving).rejects.toThrow(/^Your change was saved \(do not repeat it\).*disk is full$/u);
  expect(await here.ask('bakery', names)).toContain('Salt');
});

const MINUTE = 60_000;
test('the folder of a project that nobody uses any more can be renamed, and somebody can use it again', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const before = await here.look('bakery');
  vi.advanceTimersByTime(9 * MINUTE);
  expect(await here.version('bakery')).toBe(before);
  vi.advanceTimersByTime(9 * MINUTE);
  expect(here.open).toEqual(['bakery']);
  vi.advanceTimersByTime(2 * MINUTE);
  rename('', root, `${root}-renamed`);
  rename('', `${root}-renamed`, root);
  expect(await here.ask('bakery', names)).toContain('Salt');
});
