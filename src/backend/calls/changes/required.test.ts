/** What becomes of a step that is Done when its extension changes, or something is found again. */
import { afterEach, expect, test } from 'vitest';
import { EXTENSION, installed } from '#backend/cache/sample-extension.ts';
import { Asking } from '#backend/calls/ask-all.ts';
import { Here } from '#backend/calls/here.ts';
import { bakery, computerWith } from '#backend/calls/sample.ts';
import { Working } from '#backend/calls/sample-steps.ts';
import { put } from '#backend/files/sample.ts';

const NAME = 'Lantern lantern-0';
const BASE = { name: NAME, part: 'base' };
const [taste] = EXTENSION.validations;
const [cake] = EXTENSION.types;
const [bake, pack] = EXTENSION.stages;
const typeWith = (approval: object) => ({ types: [{ ...cake, approval }] });
const look = { ...taste, id: 'look', name: 'Look' };
const cream = { id: 'cream', name: 'Cream', about: 'White.' };
const topping = {
  id: 'topping',
  name: 'Topping',
  kind: 'choice',
  types: { 'assets/asset': 'saved' },
  choices: [cream],
};
const topped = EXTENSION.stages.map((one) => Object.assign({ requires: ['cakes/topping'] }, one));
const onlyImages = EXTENSION.stages.map((one) => Object.assign({ file_types: ['image'] }, one));

const ends: (() => void)[] = [];
afterEach(() => {
  for (const end of ends.splice(0).toReversed()) end();
});

const saying = (says: object) => {
  const all = computerWith(installed(says));
  return () => all;
};

/** The same project on a computer whose extension says something else. */
function elsewhere(root: string, says: object): Asking {
  const here = new Here([{ id: 'bakery', folder: root }], saying(says), root);
  ends.push(() => {
    here.close();
  });
  return new Asking(here, 'bakery');
}

/** The bakery with its base finished, and then on a computer whose extension says something else. */
async function finishedBefore(
  other: object,
  { first = {}, properties = {} }: { first?: object; properties?: Record<string, string | null> } = {},
  outcome: 'pass' | 'open' = 'pass',
) {
  const { root, asking, end } = bakery(saying(first));
  ends.push(end);
  put(root, 'art/lantern-0/base.txt', 'Flour');
  const working = new Working(asking);
  await asking.set({ name: NAME, properties });
  const revision = await working.send(BASE, ['art/lantern-0/base.txt']);
  await working.taste(BASE, revision, outcome);
  await working.review(BASE, revision);
  const later = elsewhere(root, other);
  const others = new Working(later);
  return { root, later, working: others, show: () => others.step(NAME, 'base.bake') };
}

test.each([
  ['says it in other words', { version: '2.0.0', validations: [{ ...taste, name: 'Flavor', proves: 'It is good.' }] }],
  ['asks for evidence', { validations: [{ ...taste, evidence: true }] }],
  ['requires another one', { validations: [taste, look] }],
  ['removes one', { validations: [] }],
  ['requires a property', { properties: [topping], stages: topped }],
  ['takes other types of files', { stages: onlyImages }],
  ['takes no open results', typeWith({ by: ['person'], open_results: 'block' })],
  ['needs a review by an agent', typeWith({ by: ['agent'], open_results: 'block' })],
])('an extension that %s from now on opens nothing', async (_, other) => {
  const { show } = await finishedBefore(other);
  expect(await show()).toMatchObject({ workflowProgress: 'done', needs: [] });
});

test('a step that is done meets the rules of today once its files change', async () => {
  const { root, working, show } = await finishedBefore({ validations: [taste, look] });
  put(root, 'art/lantern-0/base.txt', 'Rye');
  const revision = await working.send(BASE, ['art/lantern-0/base.txt']);
  await working.taste(BASE, revision);
  await expect(working.review(BASE, revision)).rejects.toThrow('- Needs Look');
  expect((await show())?.needs).toEqual(['Needs Look']);
});

test('a step can go on with a file that its stage takes no more, and gets no other one', async () => {
  const { root, working } = await finishedBefore({ stages: onlyImages });
  put(root, 'art/lantern-0/base.txt', 'Rye');
  expect(await working.send(BASE, ['art/lantern-0/base.txt'])).not.toBe('');
  put(root, 'art/lantern-0/more.txt', 'Salt');
  await expect(working.send(BASE, ['art/lantern-0/more.txt'])).rejects.toThrow(
    'more.txt can only be a supporting file',
  );
});

test('a step that was done while its stage needed no review stays done once it needs one again', async () => {
  const { root, asking, end } = bakery();
  ends.push(end);
  const base = { ...BASE, stage: 'bake' };
  put(root, 'art/lantern-0/base.txt', 'Flour');
  const working = new Working(asking);
  await working.review(base, await working.send(base, ['art/lantern-0/base.txt']), 'needs changes');
  const without = { stages: [{ ...bake, approval: null }, pack], validations: [] };
  await elsewhere(root, without).move({ ...base, status: 'done', by: 'ann' });
  const later = new Working(elsewhere(root, {}));
  expect((await later.step(NAME, 'base.bake'))?.workflowProgress).toBe('done');
});

test('nothing that somebody finds later opens a step, and they see it', async () => {
  const { working, show } = await finishedBefore({});
  await working.taste(BASE, await working.revision(NAME, 'base.bake'), 'fail', 'Stale');
  const step = await show();
  expect(step).toMatchObject({ workflowProgress: 'done', needs: [] });
  expect(step?.validations[0]).toMatchObject({ outcome: 'fail', results: [{ finding: 'Stale' }] });
});

test('a tag or a choice that a rule asks for opens a step when somebody changes it', async () => {
  const forSmall = { ...look, filter: { 'assets/tags': 'cakes/small' } };
  const tagged = await finishedBefore(
    { validations: [taste, forSmall] },
    { first: { validations: [taste, forSmall] }, properties: { 'assets/tags': null } },
  );
  await tagged.later.set({ name: NAME, properties: { tags: ['cakes/small'] } });
  expect(await tagged.show()).toMatchObject({ workflowProgress: 'changed', needs: ['Needs Look'] });
  expect((await tagged.show())?.since).toMatchObject({
    files: false,
    steps: [],
    properties: ['assets/tags'],
    results: [],
  });

  const first = { properties: [topping], stages: topped };
  const creamy = await finishedBefore(first, { first, properties: { 'cakes/topping': 'cream' } });
  expect((await creamy.show())?.workflowProgress).toBe('done');
  await creamy.later.set({ name: NAME, properties: { 'cakes/topping': null } });
  expect(await creamy.show()).toMatchObject({ workflowProgress: 'changed', needs: ['Needs a choice for Topping'] });
  await creamy.later.set({ name: NAME, properties: { 'cakes/topping': 'cream' } });
  expect((await creamy.show())?.workflowProgress).toBe('done');
});

test('a reviewer who sees that nothing changed for it sets a step to Done again', async () => {
  const { root, asking, end } = bakery();
  ends.push(end);
  const working = new Working(asking);
  put(root, 'art/lantern-0/base.txt', 'Flour');
  await working.finish(BASE, ['base.txt']);
  await working.finish({ name: NAME, part: 'top' }, ['top.txt']);
  const whole = { name: NAME, stage: 'bake' };
  await working.finish(whole, ['idea.txt']);
  put(root, 'art/lantern-0/base.txt', 'Rye');
  await working.finish(BASE, ['base.txt']);
  expect((await working.step(NAME, 'bake'))?.workflowProgress).toBe('changed');
  await working.review(whole, await working.revision(NAME, 'bake'));
  expect((await working.step(NAME, 'bake'))?.workflowProgress).toBe('done');
});

/** A pie with nothing but its two stages, which somebody finishes one after the other. */
async function pieBefore() {
  const { root, asking, end } = bakery();
  ends.push(end);
  await asking.add({
    name: 'Pie',
    type: 'asset',
    properties: { 'requested-by': 'ann', 'asset-type': 'cake' },
    folder: 'art/pie',
  });
  const finish = (by: Asking, stage: string, words: string) => {
    put(root, `art/pie/${stage}.txt`, words);
    return new Working(by).finish({ name: 'Pie', stage }, [`art/pie/${stage}.txt`]);
  };
  return { root, asking, finish };
}

const ship = { ...pack, id: 'ship', name: 'Ship' };
const shipped = { stages: [bake, pack, ship], types: [{ ...cake, stages: ['bake', 'pack', 'ship'] }] };

test('a stage that its type got since keeps nothing finished open, until the files change', async () => {
  const { root, asking, finish } = await pieBefore();
  await finish(asking, 'bake', 'Apples');
  const later = elsewhere(root, shipped);
  const progress = () => new Working(later).progress('Pie');
  expect(await progress()).toEqual(['done', 'bake: done', 'ship: to do']);
  await finish(later, 'bake', 'Pears');
  expect(await progress()).toEqual(['in progress', 'bake: done', 'ship: to do']);
});

test('a stage that its type got since is still to do when a stage goes that nobody finished', async () => {
  const { root, asking, finish } = await pieBefore();
  await asking.plan({ name: 'Pie', stage: 'pack' });
  await finish(asking, 'bake', 'Apples');
  const later = elsewhere(root, shipped);
  const progress = () => new Working(later).progress('Pie');
  expect(await progress()).toEqual(['in progress', 'bake: done', 'pack: to do', 'ship: waiting']);
  await later.unplan({ name: 'Pie', stage: 'pack' });
  expect(await progress()).toEqual(['in progress', 'bake: done', 'ship: to do']);
  await finish(later, 'ship', 'A van');
  expect(await progress()).toEqual(['done', 'bake: done', 'ship: done']);
});
