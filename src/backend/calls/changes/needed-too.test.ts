/** A file is attached with all that it needs to be shown. */
import { afterAll, expect, test } from 'vitest';
import { does } from '#backend/calls/list.ts';
import { bakery, INSTALLED, put } from '#backend/calls/sample.ts';
import { WITH_NEEDED } from '#backend/files/edition.ts';
import { PROJECT } from '#backend/files/places.ts';
import type { FileType } from '#backend/files/file-type.ts';
import { lookAtOnce, textsIn } from '#backend/files/sample-files.ts';
import * as onDisk from '#backend/files/sample-on-disk.ts';
import { calls } from '#calls/list.ts';

/** Each line of one is a file it needs. */
const list: FileType = {
  id: 'cakes/list',
  name: 'List',
  icon: 'text',
  endings: { '.list': {} },
  cover: false,
  extension: 'cakes',
  version: '1',
  drawing: '',
  missing: [],
  folder: () => '/made-up/cakes',
  code: () => ({ measure: ({ size, read }) => ({ names: read(0, size).toString().split(' ') }) }),
};
/** Each line of one is a file it loads once it runs. */
const page: FileType = {
  ...list,
  id: 'cakes/page',
  endings: { '.html': {} },
  code: () => ({ measure: ({ size, read }) => ({ loads: read(0, size).toString().split(' ') }) }),
};
const { root, here, asking, end } = bakery(() => ({ ...INSTALLED(), types: [list, page, ...INSTALLED().types] }));
const outside = onDisk.newProject().replaceAll('\\', '/');
afterAll(() => {
  end();
  onDisk.remove(outside);
});

const OWN = 'art/lantern-0';

test('the files that an attached one needs come along, also through another one, and what is attached stays as it is', async () => {
  const top = { name: 'Lantern lantern-0', part: 'top', stage: 'bake', by: 'ann' };
  put(root, `${OWN}/pie.list`, 'filling.list plate.txt gone.txt ../shared.list');
  put(root, `${OWN}/filling.list`, 'pie.list berries.txt');
  for (const place of [`${OWN}/plate.txt`, `${OWN}/berries.txt`, 'art/shared.list']) put(root, place, place);
  await asking.attach({ ...top, files: ['plate.txt'] });

  const pie = { ...top, files: ['pie.list'] };
  const first = await asking.attach(pie);
  expect(first.brought).toEqual([`${OWN}/filling.list`, `${OWN}/berries.txt`]);
  expect(first.lacking).toEqual([
    expect.stringContaining(`${OWN}/pie.list needs ${OWN}/gone.txt`),
    expect.stringContaining(`${OWN}/pie.list needs art/shared.list`),
  ]);
  const step = first.workflow?.steps.find(({ id }) => id === first.step);
  expect(step?.files.map(({ path }) => path)).toEqual([`${OWN}/plate.txt`, `${OWN}/pie.list`]);
  expect(step?.supporting.map(({ path }) => path)).toEqual(first.brought);
  expect(await asking.attach(pie)).toMatchObject({ isNew: false, brought: [], lacking: first.lacking });
});

test('a long chain of needed files comes along, and a path that nobody can attach keeps none of the others away', async () => {
  const chain = Array.from({ length: 40 }, (_, at) => `${OWN}/layer-${at}.list`);
  for (const [at, place] of chain.slice(0, -1).entries()) put(root, place, `layer-${at + 1}.list`);
  put(root, `${OWN}/layer-39.list`, String.raw`tex\b.txt`);
  put(root, `${OWN}/tex/b.txt`, 'Dark');
  const whole = { name: 'Lantern lantern-0', stage: 'pack', by: 'ann' };
  const { brought, lacking } = await asking.attach({ ...whole, files: ['layer-0.list'] });
  expect(brought).toEqual(chain.slice(1));
  expect(lacking).toEqual([expect.stringContaining(String.raw`${chain.at(-1)} needs ${OWN}/tex\b.txt: use`)]);
});

/** What a command takes, which can also name a file outside of the project. */
const typing = calls.comment.fromTerminal ?? calls.comment.takes;
const EGGS = { name: 'Buy eggs lantern-0', by: 'ann' };
/** Where the copies of a comment are, in its own folder. */
const copiesOf = (id: string) =>
  [...lookAtOnce(root).files.keys()].flatMap((place) => place.split(`/files/${id}/`).slice(1)).toSorted();

test('a file of a comment brings what it needs, also from outside of the project, but nothing hidden and no name of a folder there', async () => {
  put(root, 'maps/harbor/pier.list', '../wood.txt planks.txt gone.txt');
  put(root, 'maps/harbor/planks.txt', 'Oak');
  put(root, 'maps/wood.txt', 'Dark');
  const pier = { ...EGGS, id: 'bcdfghjk24', files: ['maps/harbor/pier.list'] };
  const first = await asking.comment(pier);
  expect(copiesOf(pier.id)).toEqual(['pier/harbor/pier.list', 'pier/harbor/planks.txt', 'pier/wood.txt']);
  expect(first.comment.files).toMatchObject([{ name: 'pier.list', needed: { files: 2, bytes: 7 } }]);
  expect(first.lacking).toEqual([expect.stringContaining('needs maps/harbor/gone.txt, which is missing')]);
  const again = await asking.comment(pier);
  expect(again.comment.files).toMatchObject([{ needed: { files: 2, bytes: 7 } }]);
  expect(textsIn(root).text(PROJECT)).toContain(`"edition": ${WITH_NEEDED}`);

  const both = await asking.comment({ ...EGGS, files: ['maps/harbor/planks.txt', 'maps/wood.txt', ...pier.files] });
  expect(both.comment.files?.map(({ needed }) => needed)).toEqual([undefined, undefined, undefined]);

  onDisk.write(`${outside}/boat.list`, 'sails/white.txt .ssh/key ../other.txt');
  for (const place of ['sails/white.txt', '.ssh/key']) onDisk.write(`${outside}/${place}`, place);
  const typed = typing.parse({
    ...EGGS,
    project: 'bakery',
    files: [`${outside}/boat.list`],
  });
  const boat = await does.comment(here, typed);
  expect(copiesOf(boat.comment.id)).toEqual(['boat/boat.list', 'boat/sails/white.txt']);
  expect(boat.lacking).toEqual([expect.stringContaining('hidden files'), expect.stringContaining('which is outside')]);
});

test('whoever attaches a page alone hears which files it loads, and nobody does who attaches them too', async () => {
  const html = 'index.html';
  for (const folder of ['build', 'art/lantern-0/build']) {
    put(root, `${folder}/${html}`, 'app.js art/a.png gone.js');
    for (const name of ['app.js', 'art/a.png']) put(root, `${folder}/${name}`, name);
  }
  put(root, 'build/level.html', 'app.js');
  const said = async (...files: string[]) => (await asking.comment({ ...EGGS, files })).lacking;
  const both = 'uses app.js and 1 more file that are not attached. To attach them too, name its folder:';
  expect(await said(`build/${html}`)).toEqual([`build/${html} ${both} build`]);
  expect(await said('build/level.html')).toEqual([
    'build/level.html uses app.js, which is not attached. To attach it too, name that file as well',
  ]);
  expect(await said('build')).toBeUndefined();
  expect(await said(`build/${html}`, 'build/app.js', 'build/art/a.png')).toBeUndefined();

  const top = { name: 'Lantern lantern-0', part: 'top', stage: 'bake', by: 'ann' };
  const own = 'art/lantern-0/build';
  expect((await asking.attach({ ...top, files: [`build/${html}`] })).lacking).toEqual([
    `${own}/${html} ${both} ${own}`,
  ]);
  expect((await asking.attach({ ...top, files: ['build'] })).lacking).toEqual([]);
});
