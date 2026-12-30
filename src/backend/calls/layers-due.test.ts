import { expect, onTestFinished, test } from 'vitest';
import { INSTALLED } from '#backend/cache/sample-extension.ts';
import { RandomLayers } from '#backend/cache/sample-layers.ts';
import { staged } from '#backend/files/formats.ts';
import { textOf } from '#backend/files/places.ts';
import { changeAlone } from '#backend/files/sample-change.ts';
import { remove } from '#backend/files/sample.ts';
import { Here } from './here.ts';
import { THREAD } from './looking-program.ts';

/** The work that others are built on, and that is built on nothing itself. */
const LOWEST =
  "select row ->> '$.place' from items where id in (select named from layers) and id not in (select id from layers)";

test('the layers of a project that is open follow by themselves once somebody changed the work below them', async () => {
  const { root } = new RandomLayers(1);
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
      return here.ask('bakery', ({ db }) => db.all("select due from layers where says like '%Rye%'"));
    })
    .toEqual([[0]]);
});
