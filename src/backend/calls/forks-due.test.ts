import { expect, onTestFinished, test } from 'vitest';
import { INSTALLED } from '#backend/cache/sample-extension.ts';
import { RandomForks } from '#backend/cache/sample-forks.ts';
import { staged } from '#backend/files/formats.ts';
import { textOf } from '#backend/files/places.ts';
import { changeAlone } from '#backend/files/sample-change.ts';
import { remove } from '#backend/files/sample.ts';
import { Here } from './here.ts';
import { THREAD } from './looking-program.ts';

/** The work that others are forked from, and that is no fork itself. */
const LOWEST =
  "select row ->> '$.place' from items where id in (select named from forks) and id not in (select id from forks)";

test('the forks of a project that is open follow by themselves once somebody changed the work below them', async () => {
  const { root } = new RandomForks(1);
  const here = new Here([{ id: 'bakery', folder: root }], INSTALLED, root, { isThorough: true, thread: THREAD });
  onTestFinished(() => {
    here.close();
    remove(root);
  });
  await here.look('bakery');
  const [place = ''] = await here.ask('bakery', ({ db }) => db.all<[string]>(LOWEST).flat());
  await changeAlone(root, (all) => {
    all.edit(staged('asset'), textOf(place), (now) => ({ ...now, name: 'Rye' }));
  });
  await expect
    .poll(async () => {
      await here.version('bakery');
      return here.ask('bakery', ({ db }) => db.all("select due from forks where says like '%Rye%'"));
    })
    .toEqual([[0]]);
});
