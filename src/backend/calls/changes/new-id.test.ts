import { afterAll, expect, test } from 'vitest';
import { bakery } from '#backend/calls/sample.ts';
import { Working } from '#backend/calls/sample-steps.ts';
import { copyFolder, put, rename } from '#backend/files/sample.ts';

const { root, here, asking, end } = bakery();
afterAll(end);

const CAKE = 'Lantern lantern-0';
const working = new Working(asking);
const stepsOf = async (name: string) => (await working.progress(name)).slice(1);

test('a copied folder becomes an asset of its own, with everything that happened', async () => {
  put(root, 'photo.png', 'Brown');
  await working.finish({ name: CAKE, stage: 'bake', part: 'base' }, ['base.txt'], { note: 'Warm' });
  const before = await stepsOf(CAKE);
  await expect(asking.newId({ folder: 'art/lantern-0' })).rejects.toThrow('does not appear to be a copy');
  copyFolder(root, 'art/lantern-0', 'art/copy');
  await here.look('bakery');
  expect((await asking.show({ name: CAKE })).problems.join('\n')).toContain('glopper new-id');
  await asking.newId({ folder: 'art/copy' });
  expect(await stepsOf('copy')).toEqual(before);
  expect(await stepsOf(CAKE)).toEqual(before);
  expect((await asking.show({ name: CAKE })).problems).toEqual([]);
  rename(root, 'art/copy', 'art/lantern-0/copy');
  await here.look('bakery');
  expect((await asking.project()).notices).toContain(
    'art/lantern-0/copy: nested inside the folder of another record (art/lantern-0). Move one of them out',
  );
});
