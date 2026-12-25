import { afterAll, expect, test } from 'vitest';
import { bakery } from '#backend/calls/sample.ts';
import { put } from '#backend/files/sample.ts';

const { root, asking, end } = bakery();
afterAll(end);

const CAKE = { name: 'Lantern lantern-0' };
const stepsOf = async () => (await asking.show(CAKE)).asset?.steps.map(({ id }) => id) ?? [];

test('a part is added, changed and removed, and comes back with what was handed in for it', async () => {
  const cream = { ...CAKE, part: 'Crème' };
  expect(await asking.addPart({ ...cream, stages: ['pack', 'bake'], inside: 'base' })).toMatchObject({
    part: 'creme',
    isNew: true,
  });
  expect(await stepsOf()).toEqual(expect.arrayContaining(['creme.bake', 'creme.pack']));
  put(root, 'art/lantern-0/cream.txt', 'Sweet');
  await asking.handIn({ ...cream, stage: 'bake', files: ['cream.txt'], by: 'ann' });
  await expect(asking.removePart({ ...CAKE, part: 'base' })).rejects.toThrow('Crème is inside base');
  await asking.setPart({ ...cream, rename: 'Icing', inside: null, stages: ['bake'] });
  expect(await stepsOf()).not.toContain('creme.pack');

  const { kept } = await asking.removePart({ ...CAKE, part: 'icing' });
  expect(kept).toEqual([{ id: 'creme.bake', name: 'Icing, bake' }]);
  expect(await stepsOf()).not.toContain('creme.bake');
  await asking.addPart({ ...CAKE, part: 'icing', stages: ['bake'] });
  await asking.addPart({ ...CAKE, part: 'Crème', stages: ['bake'] });
  const { asset } = await asking.show(CAKE);
  expect(asset?.steps.find(({ id }) => id === 'creme.bake')?.files).toHaveLength(1);
  expect(asset?.steps.find(({ id }) => id === 'creme-2.bake')?.files).toEqual([]);
});

test('nothing is taken out that a step waits for, and an optional stage comes and goes', async () => {
  const pack = { ...CAKE, stage: 'pack' };
  await asking.addPart({ ...CAKE, part: 'Candles', stages: ['bake'] });
  const waits = { ...CAKE, part: 'top', stage: 'bake', after: ['candles.bake'] };
  expect((await asking.plan(waits)).isNew).toBe(true);
  expect((await asking.plan(waits)).isNew).toBe(false);
  await expect(asking.removePart({ ...CAKE, part: 'Candles' })).rejects.toThrow('top, bake waits for Candles, bake');
  await asking.plan({ ...waits, after: [] });
  await asking.removePart({ ...CAKE, part: 'Candles' });

  await expect(asking.unplan({ ...CAKE, stage: 'bake' })).rejects.toThrow('goes through bake, so it stays');
  await asking.unplan(pack);
  expect(await stepsOf()).not.toContain('pack');
  await asking.plan(pack);
  expect(await stepsOf()).toContain('pack');
});
