/** A file is attached with all that it needs to be shown. */
import { afterAll, expect, test } from 'vitest';
import { bakery, INSTALLED, put } from '#backend/calls/sample.ts';
import type { FileType } from '#backend/files/file-type.ts';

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
const { root, asking, end } = bakery(() => ({ ...INSTALLED(), types: [list, ...INSTALLED().types] }));
afterAll(end);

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
