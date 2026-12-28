import { afterAll, expect, test } from 'vitest';
import type { Names } from '#backend/files/look-some.ts';
import { remove } from '#backend/files/sample.ts';
import { atOnce, Database } from './database.ts';
import { noticed } from './sample-noticed.ts';
import { everything, RandomProject } from './sample.ts';
import { INSTALLED } from './sample-extension.ts';
import { takeIn, takingSome } from './take-in.ts';

/** The same as in the test of `takeIn`. */
const { GLOPPER_SEED = '7', GLOPPER_ROUNDS = '10' } = process.env;

const project = new RandomProject(Number(GLOPPER_SEED));
const db = new Database();
afterAll(() => {
  db.close();
  remove(project.root);
});

/** When what the system names isn't enough, a look at everything follows. */
const taken = (names: Names) =>
  atOnce(takingSome(db, project.root, INSTALLED(), { names })) ?? takeIn(db, project.root, INSTALLED());

test('taking in only what the system names gives the same as a cache made from nothing', () => {
  takeIn(db, project.root, INSTALLED());
  for (let n = 1; n <= 3 * Number(GLOPPER_ROUNDS); n += 1) {
    const names = noticed(project.root, () => {
      project.change();
    });
    expect(taken(names)).toBeDefined();
    const fresh = new Database();
    takeIn(fresh, project.root, INSTALLED());
    expect(everything(db)).toEqual(everything(fresh));
    fresh.close();
  }
}, 120_000);
