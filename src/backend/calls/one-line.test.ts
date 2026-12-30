import { expect, test } from 'vitest';
import { type Job, OneLine } from './one-line.ts';

test('what is on the screen goes before everything that waits, and never into what is going on', async () => {
  const line = new OneLine(true);
  const did: string[] = [];
  const does = (job: Job, name: string) =>
    line.for(job).ask(async () => {
      did.push(name);
      await new Promise(setImmediate);
      did.push(`${name} is done`);
    });
  const first = does('found', 'a portion');
  await Promise.resolve();
  await Promise.resolve();
  await Promise.all([first, does('found', 'the next portion'), does('look', 'a look'), does('shown', 'an open task')]);
  const names = ['a portion', 'an open task', 'a look', 'the next portion'];
  expect(did).toEqual(names.flatMap((name) => [name, `${name} is done`]));
});
