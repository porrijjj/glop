/** A stage that a part begins only once the whole is done with the one before, because the extension says so. */
import { afterEach, expect, test } from 'vitest';
import { EXTENSION, INSTALLED, installed } from '#backend/cache/sample-extension.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import { Asking } from '#backend/calls/ask-all.ts';
import { Here } from '#backend/calls/here.ts';
import { bakery } from '#backend/calls/sample.ts';
import { Working } from '#backend/calls/sample-steps.ts';
import { put } from '#backend/files/sample.ts';

const [bake] = EXTENSION.stages;
const [cake] = EXTENSION.types;
const STAGES = ['sketch', 'shape', 'smooth'];
/** `held` is what the last stage says besides. */
const saying = (held: object) => {
  const stages = STAGES.map((id) => Object.assign({}, bake, { id, name: id }, id === 'smooth' && held));
  const all = [
    installed({ stages, types: [{ ...cake, stages: STAGES, optional: undefined }], tools: [], validations: [] }),
  ];
  return () => ({ ...INSTALLED(), ...broughtBy(all, []), extensions: all });
};
const HELD = { parts_wait_for: 'whole' };

const ends: (() => void)[] = [];
afterEach(() => {
  for (const end of ends.splice(0).toReversed()) end();
});

function workOn(root: string, asking: Asking) {
  const working = new Working(asking);
  const make = async (id: string, text = 'First') => {
    const [stage = '', part] = id.split('.').toReversed();
    put(root, `art/fox/${id}.txt`, text);
    const at = { name: 'Fox', stage, ...(part !== undefined && { part }) };
    await working.review(at, await working.send(at, [`art/fox/${id}.txt`]));
  };
  const isAt = async (id: string) => (await working.step('Fox', id))?.workflowProgress;
  return { root, asking, make, isAt };
}

/** A fox with a head, whose own shape and that of the whole nobody has done yet. */
async function newFox(held: object) {
  const { root, asking, end } = bakery(saying(held));
  ends.push(end);
  await asking.add({ type: 'asset', assetType: 'cake', name: 'Fox', folder: 'art/fox', by: 'ann' });
  await asking.addPart({ name: 'Fox', part: 'head', stages: ['shape', 'smooth'] });
  const fox = workOn(root, asking);
  await fox.make('sketch');
  await fox.make('head.shape');
  return fox;
}

/** The same project after an update of its extension. */
function updated(root: string) {
  const here = new Here([{ id: 'bakery', folder: root }], saying(HELD), root);
  ends.push(() => {
    here.close();
  });
  return workOn(root, new Asking(here, 'bakery'));
}

test('a part that was done stays done after the update, although its whole was approved after it', async () => {
  const { root, make } = await newFox({});
  await make('head.smooth');
  await make('shape');
  const after = updated(root);
  expect(await after.isAt('head.smooth')).toBe('done');
  // Also when the whole changes, until somebody goes on with the part itself
  await after.make('shape', 'Second');
  expect(await after.isAt('head.smooth')).toBe('done');
  await after.make('head.smooth', 'Second');
  await after.make('shape', 'Third');
  expect(await after.isAt('head.smooth')).toBe('changed');
});

test('a part that is done while the whole is open stays done, and waits once it changes', async () => {
  const { root, make } = await newFox({});
  await make('head.smooth');
  const after = updated(root);
  expect(await after.isAt('head.smooth')).toBe('done');
  put(root, 'art/fox/more.txt', 'Fur');
  await after.asking.attach({ name: 'Fox', part: 'head', stage: 'smooth', files: ['art/fox/more.txt'], by: 'ann' });
  expect(await after.isAt('head.smooth')).toBe('waiting');
});

test('a part waits for the whole, unless somebody plans that it does not', async () => {
  const { asking, make, isAt } = await newFox(HELD);
  const smooth = { name: 'Fox', part: 'head', stage: 'smooth' };
  await expect(asking.move({ ...smooth, status: 'in progress', by: 'ann' })).rejects.toThrow('is waiting for shape');
  await asking.plan({ ...smooth, after: [] });
  expect(await isAt('head.smooth')).toBe('to do');
  await asking.plan(smooth); // which says nothing about it
  expect(await isAt('head.smooth')).toBe('to do');
  await asking.plan({ ...smooth, after: ['sketch'] });
  expect(await isAt('head.smooth')).toBe('waiting');
  await make('shape');
  expect(await isAt('head.smooth')).toBe('to do');
});
