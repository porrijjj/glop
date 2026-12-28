import { expect, onTestFinished, test } from 'vitest';
import { Database } from '#backend/cache/database.ts';
import { Project } from '#backend/cache/project.ts';
import { INSTALLED } from '#backend/cache/sample-extension.ts';
import { noticed } from '#backend/cache/sample-noticed.ts';
import { everything, RandomProject } from '#backend/cache/sample.ts';
import { takeIn } from '#backend/cache/take-in.ts';
import { remove, taskNamed } from '#backend/files/sample.ts';
import { change } from '#backend/files/save.ts';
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
    const names = noticed(root, () => {
      change(root, (all) => all.record(taskNamed(`Rye ${n}`), { what: 'created', to: 'to-do' }));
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
  const looking = new Looking(project, root, { isThorough: true, isAlone: true });
  // A first look takes in everything, and any other one only what differs
  const looks = [{ tell: () => {} }, {}];
  for (const wants of Array.from({ length: Number(GLOPPER_ROUNDS) / 5 }, () => looks).flat()) {
    await changeDuring(looking, looking.all(wants));
    const fresh = new Database();
    takeIn(fresh, root, INSTALLED());
    expect(everything(known)).toEqual(everything(fresh));
    fresh.close();
  }
}, 120_000);
