/** A folder that somebody names, such as a finished game, comes with everything in it. */
import { afterAll, expect, test } from 'vitest';
import { bakery, put } from '#backend/calls/sample.ts';
import { OLDEST, WITH_NEEDED } from '#backend/files/edition.ts';
import { PROJECT } from '#backend/files/places.ts';
import { lookAtOnce, textsIn } from '#backend/files/sample-files.ts';

const { root, asking, end } = bakery();
afterAll(end);

const GAME = {
  'index.html': '<title>Harbor &amp; docks</title><script src="app.js">',
  'app.js': 'load("data/level.bin")',
  'data/level.bin': '12345',
};
const game = (folder: string) => {
  for (const [name, content] of Object.entries(GAME)) put(root, `${folder}/${name}`, content);
};
const project = () => textsIn(root).text(PROJECT);
const copied = () => [...lookAtOnce(root).files.keys()].filter((place) => place.includes('/harbor'));

test('a folder is one file of a comment that has the others with it, and the project then needs a newer Glopper', async () => {
  game('builds/harbor');
  put(root, 'builds/harbor/.env', 'KEY = 1');
  put(root, 'builds/harbor/data/.cache/level.bin', '1');
  game('builds/source');
  put(root, 'builds/source/tools/node_modules/saw/index.js', '1');
  put(root, 'builds/notes/plan.txt', 'Later');
  const on = { name: 'Buy eggs lantern-0', by: 'ann' };
  await expect(asking.comment({ ...on, files: ['builds/notes'] })).rejects.toThrow('has no index.html');
  await expect(asking.comment({ ...on, files: ['builds/source'] })).rejects.toThrow('not a finished build');
  await expect(asking.comment({ ...on, files: ['glopper'] })).rejects.toThrow('contains a glopper folder');
  await asking.comment({ ...on, text: 'Soon', files: ['builds/notes/plan.txt'] });
  expect(project()).toContain(`"edition": ${OLDEST}`);

  const first = await asking.comment({ ...on, id: 'bcdfghjk23', files: ['builds/harbor'] });
  const bytes = GAME['app.js'].length + GAME['data/level.bin'].length;
  expect(first.comment.files).toMatchObject([{ name: 'Harbor & docks', needed: { files: 2, bytes } }]);
  const folder = first.comment.files?.[0]?.path.replace('/index.html', '');
  expect(copied().toSorted()).toEqual(['app.js', 'data/level.bin', 'index.html'].map((name) => `${folder}/${name}`));
  expect(project()).toContain(`"edition": ${WITH_NEEDED}`);

  const again = await asking.comment({ ...on, id: 'bcdfghjk23', files: ['builds/harbor'] });
  expect(again.comment.files).toEqual(first.comment.files);
});

test('a stage gets all files of a folder, so that a review covers each of them', async () => {
  game('art/lantern-0/game');
  const top = { name: 'Lantern lantern-0', part: 'top', stage: 'bake', by: 'ann' };
  const { folders, workflow, step } = await asking.attach({ ...top, files: ['game'] });
  expect(folders).toMatchObject([{ folder: 'game', files: 3 }]);
  expect(workflow?.steps.find(({ id }) => id === step)).toMatchObject({
    files: [{ path: 'art/lantern-0/game/index.html', name: 'Harbor & docks' }],
    supporting: [{ path: 'art/lantern-0/game/app.js' }, { path: 'art/lantern-0/game/data/level.bin' }],
  });
});
