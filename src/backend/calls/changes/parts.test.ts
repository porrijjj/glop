import { afterAll, expect, test } from 'vitest';
import { bakery } from '#backend/calls/sample.ts';
import { Working } from '#backend/calls/sample-steps.ts';
import { put, remove } from '#backend/files/sample.ts';

const { root, asking, end } = bakery();
afterAll(end);

const working = new Working(asking);
const CAKE = { name: 'Lantern lantern-0' };
const stepsOf = async () => (await asking.show(CAKE)).workflow?.steps.map(({ id }) => id) ?? [];

test('a part is added, changed and removed, and comes back with its files', async () => {
  const cream = { ...CAKE, part: 'Crème' };
  const { part, isNew } = await asking.addPart({ ...cream, stages: ['pack', 'bake'], inside: 'base' });
  expect(isNew).toBe(true);
  expect(await stepsOf()).toEqual(expect.arrayContaining([`${part}.bake`, `${part}.pack`]));
  put(root, 'art/lantern-0/cream.txt', 'Sweet');
  await asking.attach({ ...cream, stage: 'bake', files: ['cream.txt'], by: 'ann' });
  await expect(asking.removePart({ ...CAKE, part: 'base' })).rejects.toThrow('Crème is nested inside base');
  await asking.setPart({ ...cream, rename: 'Icing', inside: null, stages: ['bake'] });
  expect(await stepsOf()).not.toContain(`${part}.pack`);

  const { kept } = await asking.removePart({ ...CAKE, part: 'icing' });
  expect(kept).toEqual([{ id: `${part}.bake`, name: 'Icing, bake' }]);
  expect(await stepsOf()).not.toContain(`${part}.bake`);
  await asking.addPart({ ...CAKE, part: 'icing', stages: ['bake'] });
  const other = await asking.addPart({ ...CAKE, part: 'Crème', stages: ['bake'] });
  const { workflow } = await asking.show(CAKE);
  expect(workflow?.steps.find(({ id }) => id === `${part}.bake`)?.files).toHaveLength(1);
  expect(workflow?.steps.find(({ id }) => id === `${other.part}.bake`)?.files).toEqual([]);
});

test('a part whose name has other letters than an ID gets one of its own', async () => {
  const names = ['Lid', '冠', '蓋', '冠 2'];
  const ids = names.map(async (part) => (await asking.addPart({ ...CAKE, part, stages: ['bake'] })).part);
  const [plain, ...others] = await Promise.all(ids);
  expect([plain, new Set(others).size]).toEqual(['lid', 3]);
  await asking.setPart({ ...CAKE, part: 'Lid', rename: 'Cover' });
  const again = await asking.addPart({ ...CAKE, part: 'Lid', stages: ['bake'] });
  expect(again.part).not.toBe('lid');
});

test('nothing is taken out that a step waits for, and an optional stage comes and goes', async () => {
  const pack = { ...CAKE, stage: 'pack' };
  await asking.addPart({ ...CAKE, part: 'Candles', stages: ['bake'] });
  const waits = { ...CAKE, part: 'top', stage: 'bake', after: ['candles.bake'] };
  expect((await asking.plan(waits)).isNew).toBe(true);
  expect((await asking.plan(waits)).isNew).toBe(false);
  await expect(asking.removePart({ ...CAKE, part: 'Candles' })).rejects.toThrow('top, bake depends on Candles, bake');
  await asking.plan({ ...waits, after: [] });
  await asking.removePart({ ...CAKE, part: 'Candles' });

  await expect(asking.unplan({ ...CAKE, stage: 'bake' })).rejects.toThrow('bake is required for every Cake');
  await asking.unplan(pack);
  expect(await stepsOf()).not.toContain('pack');
  await asking.plan(pack);
  expect(await stepsOf()).toContain('pack');
});

test('a whole goes on saying what it was made from after a part of it has another file', async () => {
  const bake = { ...CAKE, stage: 'bake', by: 'ann' };
  const infoOf = async () => (await asking.file({ ...CAKE, path: 'art/lantern-0/whole.txt' })).file.info.sources;
  for (const [path, words] of [
    ['r1/filling.txt', 'Plum'],
    ['r2/filling.txt', 'Pear'],
    ['whole.txt', 'Tart'],
  ] as const)
    put(root, `art/lantern-0/${path}`, words);
  const filling = { ...bake, part: 'Filling' };
  await asking.addPart({ ...CAKE, part: 'Filling', stages: ['bake'] });
  const plums = { sources: [{ name: 'Plums', author: 'Rosa', license: { name: 'Free' } }], tools: [{ name: 'Pot' }] };
  await working.finish(filling, ['r1/filling.txt'], { fileInfo: { 'r1/filling.txt': plums } });
  const whole = { ...bake, files: ['whole.txt'], fileInfo: { 'whole.txt': { sources: [{ file: 'r1/filling.txt' }] } } };
  await asking.attach(whole);
  const place = 'art/lantern-0/r1/filling.txt';
  expect(await infoOf()).toEqual([{ name: 'filling.txt', file: place }, expect.objectContaining({ name: 'Plums' })]);

  await asking.attach({ ...filling, files: ['r2/filling.txt'] });
  await asking.detach({ ...filling, files: ['r1/filling.txt'] });
  const [first, ...others] = await infoOf();
  expect(first).toEqual({ name: 'filling.txt', file: place, state: 'replaced' });
  expect(others).toMatchObject([{ name: 'Plums', from: ['filling.txt'] }]);
  await asking.removePart({ ...CAKE, part: 'Filling' });
  remove(`${root}/${place}`);
  put(root, 'art/lantern-0/whole.txt', 'Tart with cream');
  await asking.attach(whole);
  expect((await infoOf())[0]).toEqual({ name: 'r1/filling.txt', state: 'missing' });
  expect((await asking.show(CAKE)).problems).toEqual([]);
  put(root, 'art/lantern-0/photo.txt', 'Brown');
  const other = { 'whole.txt': { sources: [{ file: 'photo.txt' }] } };
  await expect(asking.attach({ ...whole, fileInfo: other })).rejects.toThrow('photo.txt, which is not a file of this');
});
