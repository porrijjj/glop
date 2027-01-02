import { afterAll, expect, test } from 'vitest';
import { bakery } from '#backend/calls/sample.ts';
import { Working } from '#backend/calls/sample-steps.ts';
import { put } from '#backend/files/sample.ts';

const { root, here, asking, end } = bakery();
afterAll(end);

const NAME = 'Lantern lantern-0';
const BASE = { name: NAME, part: 'base' };
const working = new Working(asking);
const finish = (file: string) => {
  put(root, `art/lantern-0/${file}`, file);
  return working.finish(BASE, [file]);
};

test('a step shows each time what it had before, and what was said about it', async () => {
  await finish('first/base.txt');
  const first = await working.revision(NAME, 'base.bake');
  await asking.detach({ ...BASE, files: ['first/base.txt'], by: 'ann' });
  await finish('second/base.txt');
  const { step, earlierFiles } = await asking.show({ ...BASE, stage: 'bake' }).then(({ workflow, ...shown }) => ({
    ...shown,
    step: workflow?.steps.find(({ id }) => id === 'base.bake'),
  }));
  // The first ones are those that the made-up project began with
  expect(earlierFiles?.[0]).toMatchObject({ revision: first });
  expect(earlierFiles?.[0]?.files.map(({ path }) => path)).toContain('art/lantern-0/first/base.txt');
  expect(step?.review).toMatchObject({ status: 'done', note: 'Good' });
  expect(step?.review?.revision).not.toBe(first);
  expect(step?.earlier).toMatchObject([{ review: { revision: first }, results: [{ finding: 'Sweet' }] }]);
});

test('a step that is done says what is different since', async () => {
  put(root, 'art/lantern-0/more.txt', 'Sugar');
  await asking.attach({ ...BASE, files: ['more.txt'], by: 'ann' });
  const nothing = { files: false, steps: [], properties: [] };
  expect(await working.step(NAME, 'base.bake')).toMatchObject({
    workflowProgress: 'changed',
    since: { ...nothing, files: true, changed: [{ path: 'art/lantern-0/more.txt', became: 'attached' }] },
  });
  const others = async () => {
    await here.look('bakery');
    return (await working.step(NAME, 'base.bake'))?.since?.changed.map(({ became }) => became);
  };
  await asking.detach({ ...BASE, files: ['more.txt'], by: 'ann' });
  put(root, 'art/lantern-0/second/base.txt', 'Salt');
  expect(await others()).toEqual(['changed']);
  put(root, 'art/lantern-0/second/base.txt', 'second/base.txt');
  await here.look('bakery');
  const again = await working.step(NAME, 'base.bake');
  expect(again?.workflowProgress).toBe('done');
  expect(again).not.toHaveProperty('since');

  put(root, 'art/lantern-0/top.txt', 'Cream');
  await working.finish({ name: NAME, part: 'top' }, ['top.txt']);
  await working.finish({ name: NAME, stage: 'bake' }, ['idea.txt']);
  await finish('third/base.txt');
  expect(await working.step(NAME, 'bake')).toMatchObject({ since: { ...nothing, steps: ['base.bake'] } });
});

test('whoever asks for a review with the files of the last Done hears what changed since', async () => {
  const same = { steps: ['base.bake'], properties: [] };
  const bake = { name: NAME, stage: 'bake' };
  await asking.move({ ...bake, status: 'in review', by: 'ann' });
  expect(await working.step(NAME, 'bake')).toMatchObject({ workflowProgress: 'in review', same });
  put(root, 'art/lantern-0/idea.txt', 'With the third base');
  await asking.move({ ...bake, status: 'in progress', by: 'ann' });
  expect(await working.step(NAME, 'bake')).not.toHaveProperty('same');
});
