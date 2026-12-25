import { afterAll, expect, test } from 'vitest';
import { bakery } from '#backend/calls/sample.ts';
import { put } from '#backend/files/sample.ts';

const { root, asking, end } = bakery();
afterAll(end);

const CAKE = { name: 'Lantern lantern-0' };
const stepsOf = async () => (await asking.show(CAKE)).asset?.steps.map(({ id }) => id) ?? [];

test('a part is added, changed and removed, and comes back with what was handed in for it', async () => {
  const cream = { ...CAKE, part: 'Crème' };
  const { part, isNew } = await asking.addPart({ ...cream, stages: ['pack', 'bake'], inside: 'base' });
  expect(isNew).toBe(true);
  expect(await stepsOf()).toEqual(expect.arrayContaining([`${part}.bake`, `${part}.pack`]));
  put(root, 'art/lantern-0/cream.txt', 'Sweet');
  await asking.handIn({ ...cream, stage: 'bake', files: ['cream.txt'], by: 'ann' });
  await expect(asking.removePart({ ...CAKE, part: 'base' })).rejects.toThrow('Crème is inside base');
  await asking.setPart({ ...cream, rename: 'Icing', inside: null, stages: ['bake'] });
  expect(await stepsOf()).not.toContain(`${part}.pack`);

  const { kept } = await asking.removePart({ ...CAKE, part: 'icing' });
  expect(kept).toEqual([{ id: `${part}.bake`, name: 'Icing, bake' }]);
  expect(await stepsOf()).not.toContain(`${part}.bake`);
  await asking.addPart({ ...CAKE, part: 'icing', stages: ['bake'] });
  const other = await asking.addPart({ ...CAKE, part: 'Crème', stages: ['bake'] });
  const { asset } = await asking.show(CAKE);
  expect(asset?.steps.find(({ id }) => id === `${part}.bake`)?.files).toHaveLength(1);
  expect(asset?.steps.find(({ id }) => id === `${other.part}.bake`)?.files).toEqual([]);
});

test('a part whose name has other letters than an ID gets one of its own', async () => {
  const names = ['Lid', '冠', '蓋', '冠 2'];
  const ids = names.map(async (part) => (await asking.addPart({ ...CAKE, part, stages: ['bake'] })).part);
  const [plain, ...others] = await Promise.all(ids);
  expect([plain, new Set(others).size]).toEqual(['lid', 3]);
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
