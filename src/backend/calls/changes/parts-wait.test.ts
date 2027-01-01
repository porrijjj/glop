/** A stage that a part begins only once the whole is done with the one before, because the extension says so. */
import { afterEach, beforeAll, expect, test } from 'vitest';
import { EXTENSION, INSTALLED, installed } from '#backend/cache/sample-extension.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import { Asking } from '#backend/calls/ask-all.ts';
import { Here } from '#backend/calls/here.ts';
import { type Bakery, bakery } from '#backend/calls/sample.ts';
import { once } from '#backend/calls/sample-once.ts';
import { Working } from '#backend/calls/sample-steps.ts';
import { put } from '#backend/files/sample.ts';

const [bake] = EXTENSION.stages;
const [cake] = EXTENSION.types;
const STAGES = ['sketch', 'shape', 'smooth', 'ship'];
/** `held` is what smooth says besides. */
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
  const isAt = async (id: string, name = 'Fox') => (await working.step(name, id))?.workflowProgress;
  return { root, asking, make, isAt };
}

/** What `work` does in a project, a new one or that of `start`. Each test that asks for it gets one of its own that is as far. */
function foxAfter(
  held: object,
  work: (fox: Fox) => Promise<unknown>,
  start: () => Bakery | Promise<Bakery> = () => bakery(saying(held)),
) {
  const { make, copy } = once(saying(held), async () => {
    const project = await start();
    await work(workOn(project.root, project.asking));
    return [project, undefined];
  });
  beforeAll(make);
  return async () => (await copy())[0];
}
type Fox = ReturnType<typeof workOn>;

const add = async ({ asking }: Fox) => {
  await asking.add({ type: 'asset', assetType: 'cake', name: 'Fox', folder: 'art/fox', by: 'ann' });
  await asking.addPart({ name: 'Fox', part: 'head', stages: ['shape', 'smooth', 'ship'] });
};
/** A fox with a head, whose shape is done and that of the whole isn't. */
const begin = async (fox: Fox) => {
  await add(fox);
  for (const id of ['sketch', 'head.shape']) await fox.make(id);
};
const begun = foxAfter({}, begin);
const begunHeld = foxAfter(HELD, begin);
const SMOOTH = ['hat.smooth', 'tail.smooth', 'head.smooth', 'smooth'];
const shaped = foxAfter(HELD, async (fox) => {
  await add(fox);
  await fox.asking.addPart({ name: 'Fox', part: 'hat', inside: 'head', stages: ['shape', 'smooth'] });
  await fox.asking.addPart({ name: 'Fox', part: 'tail', stages: ['shape', 'smooth'] });
  for (const id of ['sketch', 'hat.shape', 'tail.shape', 'head.shape', 'shape']) await fox.make(id);
});
const finished = foxAfter(
  HELD,
  async ({ make }) => {
    for (const id of SMOOTH) await make(id);
  },
  shaped,
);

async function newFox(made: () => Promise<Bakery>): Promise<Fox> {
  const { root, asking, end } = await made();
  ends.push(end);
  return workOn(root, asking);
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
  const { root, make } = await newFox(begun);
  await make('head.smooth');
  await make('shape');
  const after = updated(root);
  expect(await after.isAt('head.smooth')).toBe('done');
  await after.make('shape', 'Second');
  expect(await after.isAt('head.smooth')).toBe('done');
});

test('a part that changes opens only itself again, what it is inside and the whole', async () => {
  const { make, isAt } = await newFox(finished);
  const all = () => Promise.all(SMOOTH.map((id) => isAt(id)));
  expect(await all()).toEqual(['done', 'done', 'done', 'done']);
  await make('hat.shape', 'Second');
  expect(await all()).toEqual(['waiting', 'done', 'waiting', 'waiting']);
  for (const id of ['head.shape', 'shape']) await make(id);
  expect(await all()).toEqual(['changed', 'done', 'waiting', 'waiting']);
  await make('hat.smooth');
  expect(await all()).toEqual(['done', 'done', 'changed', 'waiting']);
  await make('head.smooth');
  expect(await all()).toEqual(['done', 'done', 'done', 'changed']);
});

test('a part that is done while the whole is open stays done, and waits once it changes', async () => {
  const { root, make } = await newFox(begun);
  await make('head.smooth');
  const after = updated(root);
  expect(await after.isAt('head.smooth')).toBe('done');
  put(root, 'art/fox/more.txt', 'Fur');
  await after.asking.attach({ name: 'Fox', part: 'head', stage: 'smooth', files: ['art/fox/more.txt'], by: 'ann' });
  expect(await after.isAt('head.smooth')).toBe('waiting');
});

test('a part waits for the whole, unless somebody plans that it does not', async () => {
  const { asking, make, isAt } = await newFox(begunHeld);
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

test('every later stage of a part that was done stays done after the update, also in parts of parts', async () => {
  const { root, asking, make } = await newFox(begun);
  await asking.addPart({ name: 'Fox', part: 'eye', inside: 'head', stages: ['smooth', 'ship'] });
  for (const id of ['eye.smooth', 'head.smooth', 'eye.ship', 'head.ship', 'shape']) await make(id);
  const after = updated(root);
  const steps = ['eye.smooth', 'head.smooth', 'eye.ship', 'head.ship'];
  const all = () => Promise.all(steps.map((id) => after.isAt(id)));
  expect(await all()).toEqual(steps.map(() => 'done'));
  await after.make('shape', 'Second');
  expect(await all()).toEqual(steps.map(() => 'done'));
});

test('a whole that is planned after a part that was done stays as it was, and otherwise it says how to solve that', async () => {
  const { root, asking, make } = await newFox(begun);
  await asking.addPart({ name: 'Fox', part: 'body', stages: ['shape'] });
  await asking.plan({ name: 'Fox', part: 'body', stage: 'shape', after: ['head.smooth'] });
  const open = updated(root);
  expect((await open.asking.show({ name: 'Fox' })).problems).toEqual([
    expect.stringMatching(/^Circular step dependency: .*\. Ask an agent .* head\.smooth$/u),
  ]);
  await make('head.smooth');
  const done = updated(root);
  expect((await done.asking.show({ name: 'Fox' })).problems).toEqual([]);
  expect(await done.isAt('head.smooth')).toBe('done');
  expect(await done.isAt('body.shape')).toBe('to do');
  for (const id of ['body.shape', 'shape']) await done.make(id);
  expect(await done.isAt('head.smooth')).toBe('done');
  expect(await done.isAt('body.shape')).toBe('done');
});

test('whoever follows that message solves it', async () => {
  const { root, asking } = await newFox(begun);
  await asking.addPart({ name: 'Fox', part: 'body', stages: ['shape'] });
  await asking.plan({ name: 'Fox', part: 'body', stage: 'shape', after: ['head.smooth'] });
  const after = updated(root);
  await after.asking.plan({ name: 'Fox', part: 'head', stage: 'smooth', after: [] });
  expect((await after.asking.show({ name: 'Fox' })).problems).toEqual([]);
  expect(await after.isAt('head.smooth')).toBe('to do');
});
