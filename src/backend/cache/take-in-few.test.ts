import { afterAll, expect, test } from 'vitest';
import { lookAtOnce } from '#backend/storage/disk/at-once.ts';
import type { Names } from '#backend/files/names.ts';
import { remove } from '#backend/files/sample.ts';
import { atOnce, Database } from './database.ts';
import { differing } from './differing.ts';
import { noticed } from './sample-noticed.ts';
import { everything, RandomProject } from './sample.ts';
import { INSTALLED } from './sample-extension.ts';
import { takeIn, takingSome } from './take-in.ts';

/** The same as in the test of `takeIn`. */
const { GLOPPER_SEED = '7', GLOPPER_ROUNDS = '10' } = process.env;

const project = new RandomProject(Number(GLOPPER_SEED));
const [told, looked] = [new Database(), new Database()];
afterAll(() => {
  told.close();
  looked.close();
  remove(project.root);
});

/** When these places aren't enough, a look at everything follows. */
const taken = (db: Database, names: Names | undefined) =>
  (names && atOnce(takingSome(db, project.root, INSTALLED(), { names }))) ?? takeIn(db, project.root, INSTALLED());

test('taking in only what the system names, or what a look finds, gives the same as a cache made from nothing', async () => {
  for (const db of [told, looked]) takeIn(db, project.root, INSTALLED());
  for (let n = 1; n <= 3 * Number(GLOPPER_ROUNDS); n += 1) {
    const names = await noticed(project.root, () => {
      project.change();
    });
    taken(told, names);
    taken(looked, atOnce(differing(looked, project.root, INSTALLED(), lookAtOnce(project.root))));
    const fresh = new Database();
    takeIn(fresh, project.root, INSTALLED());
    expect(everything(told)).toEqual(everything(fresh));
    expect(everything(looked)).toEqual(everything(fresh));
    fresh.close();
  }
}, 120_000);
