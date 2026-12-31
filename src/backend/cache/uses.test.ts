import { afterAll, expect, test } from 'vitest';
import { remove } from '#backend/files/sample.ts';
import { Database } from './database.ts';
import { everything, madeAnew } from './sample.ts';
import { INSTALLED } from './sample-extension.ts';
import { noticed } from './sample-noticed.ts';
import { takeIn } from './sample-take.ts';
import { takeInSome } from './sample-take-some.ts';
import { RandomUses } from './sample-uses.ts';

/** The same as in the test of `takeIn`. */
const { GLOPPER_SEED = '7', GLOPPER_ROUNDS = '10' } = process.env;

const project = new RandomUses(Number(GLOPPER_SEED));
const [told, looked] = [new Database(), new Database()];
afterAll(() => {
  told.close();
  looked.close();
  remove(project.root);
});

test('records that use one another are the same after each change as in a cache made from nothing', async () => {
  for (const db of [told, looked]) await takeIn(db, project.root, INSTALLED());
  for (let n = 1; n <= 4 * Number(GLOPPER_ROUNDS); n += 1) {
    const names = await noticed(project.root, () => {
      project.change();
    });
    await takeInSome(told, project.root, names);
    await takeIn(looked, project.root, INSTALLED());
    const fresh = await madeAnew(project.root);
    expect(everything(told)).toEqual(fresh);
    expect(everything(looked)).toEqual(fresh);
  }
}, 120_000);
