import { expect, onTestFinished, test, vi } from 'vitest';
import { Database } from '#backend/cache/database.ts';
import { Project } from '#backend/cache/project.ts';
import { INSTALLED } from '#backend/cache/sample-extension.ts';
import { noticed } from '#backend/cache/sample-noticed.ts';
import { everything, RandomProject } from '#backend/cache/sample.ts';
import { takeIn } from '#backend/cache/sample-take.ts';
import { changeAlone } from '#backend/files/sample-change.ts';
import { fill, put, remove, taskNamed } from '#backend/files/sample.ts';
import { Looking } from './looking.ts';

/** The same as in the test of `takeIn`. */
const { GLOPPER_SEED = '7', GLOPPER_ROUNDS = '10' } = process.env;

const made = new RandomProject(Number(GLOPPER_SEED));
const { root } = made;

const turns = async (all: number): Promise<void> => {
  for (let n = 0; n < all; n += 1) await new Promise(setImmediate);
};

/** Changes the project again and again until this look is over, and says each time where, as the system does. */
async function changeDuring(looking: Looking, look: Promise<unknown>): Promise<void> {
  const going = new Set([look]);
  const ends = look.finally(() => going.clear());
  const heard: Promise<unknown>[] = [ends];
  for (let n = 0; n < 40 && going.size > 0; n += 1) {
    await turns(n % 4);
    const names = await noticed(root, async () => {
      await changeAlone(root, (all) => all.record(taskNamed(`Rye ${n}`), { what: 'created', to: 'to-do' }));
      made.change();
    });
    const tell = async () => {
      await turns((n * 7) % 10);
      if ((await looking.some(names)) === undefined) await looking.all({ isLost: true });
    };
    heard.push(tell());
  }
  await Promise.all(heard);
}

test('nothing is lost that somebody changes while a look at everything goes on', async () => {
  const project = new Project('bakery', root, INSTALLED);
  const known = new Database(`${root}/.glopper/cache.db`);
  onTestFinished(() => {
    known.close();
    project.close();
    remove(root);
  });
  const looking = new Looking(project, { isThorough: true, isAlone: true });
  // A first look takes in everything, and any other one only what differs
  const looks = [{ tell: () => {} }, {}];
  for (const wants of Array.from({ length: Number(GLOPPER_ROUNDS) / 5 }, () => looks).flat()) {
    await changeDuring(looking, looking.all(wants));
    const fresh = new Database();
    await takeIn(fresh, root, INSTALLED());
    expect(everything(known)).toEqual(everything(fresh));
    fresh.close();
  }
}, 120_000);

test('how far a first look is only grows, also while it reads large files, and is never all of it before the end', async () => {
  const files = ['a', 'b', 'c'].map((name) => ({ path: `files/${name}.bin` }));
  const other = new RandomProject(1).root;
  const { place } = fill(other, (all) =>
    all.record({ ...taskNamed('Whisk'), files }, { what: 'created', to: 'to-do' }),
  );
  for (const { path } of files) put(other, `${place}/${path}`, Buffer.alloc(20 << 20));
  const project = new Project('bakery', other, INSTALLED);
  onTestFinished(() => {
    project.close();
    remove(other);
  });
  const told: number[] = [];
  await new Looking(project, { isThorough: true, isAlone: true }).all({ tell: (share) => told.push(share) });
  expect(told).toEqual(told.toSorted((a, b) => a - b));
  expect(told.at(-1)).toBeLessThan(1);
  expect(told.length).toBeGreaterThan(40); // one for nearly each MB
});

/** One that nothing was taken in of yet, and who looks at it. */
function unread() {
  const { root: folder } = new RandomProject(1);
  const project = new Project('bakery', folder, INSTALLED);
  onTestFinished(() => {
    vi.restoreAllMocks();
    project.close();
    remove(folder);
  });
  return { folder, project, looking: new Looking(project, { isThorough: false, isAlone: true }) };
}

test('a look at everything has all of what another Glopper changes while it goes on', async () => {
  const { folder, project, looking } = unread();
  const { changes } = project.storage;
  const saved = async () => {
    await changeAlone(folder, (all) => all.record(taskNamed('Rye'), { what: 'created', to: 'to-do' }));
    return changes();
  };
  vi.spyOn(project.storage, 'changes').mockImplementationOnce(changes).mockImplementationOnce(saved);
  await looking.all();
  expect(project.ask(({ db }) => db.all<[string]>('select name from items').flat())).toContain('Rye');
});

test('a look at everything begins only once somebody hears what changes from then on', async () => {
  const { project, looking } = unread();
  const { listen, changes } = project.storage;
  const order: string[] = [];
  vi.spyOn(project.storage, 'listen').mockImplementation(async (listener) => {
    await turns(9);
    const listening = await listen(listener);
    order.push('hears');
    return listening;
  });
  vi.spyOn(project.storage, 'changes').mockImplementation(() => {
    order.push('looks');
    return changes();
  });
  const hearing = looking.hear();
  await looking.all();
  hearing.close();
  expect(order[0]).toBe('hears');
});
