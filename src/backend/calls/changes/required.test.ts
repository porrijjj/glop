/** What becomes of a step that is Done when its extension changes, or something is found again. */
import { afterEach, expect, test } from 'vitest';
import { EXTENSION, INSTALLED, installed } from '#backend/cache/sample-extension.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import { Asking } from '#backend/calls/ask-all.ts';
import { Here } from '#backend/calls/here.ts';
import { bakery } from '#backend/calls/sample.ts';
import { put } from '#backend/files/sample.ts';

const NAME = 'Lantern lantern-0';
const [taste] = EXTENSION.validations;
const [cake] = EXTENSION.types;
const [bake, pack] = EXTENSION.stages;
const typeWith = (approval: object) => ({ types: [{ ...cake, approval }] });
const look = { ...taste, id: 'look', name: 'Look' };
const cream = { id: 'cream', name: 'Cream', about: 'White.' };
const topping = { id: 'topping', name: 'Topping', kind: 'choice', types: { asset: 'saved' }, choices: [cream] };
const topped = EXTENSION.stages.map((one) => Object.assign({ requires: ['cakes/topping'] }, one));

const ends: (() => void)[] = [];
afterEach(() => {
  for (const end of ends.splice(0).toReversed()) end();
});

/** What somebody can do with the base of the cake. */
function baseOf(asking: Asking, revision: string) {
  const about = { name: NAME, part: 'base', stage: 'bake', revision };
  return {
    show: async () => (await asking.show({ name: NAME })).workflow?.steps.find(({ id }) => id === 'base.bake'),
    found: (validation: string, outcome: 'pass' | 'fail' | 'open', finding = 'Tried') =>
      asking.result({ ...about, validation, outcome, finding }),
    approve: (finding: string, userType: 'person' | 'agent' = 'person') =>
      asking.review({ ...about, verdict: 'approved', finding, by: 'Theo', userType }),
    finish: () => asking.move({ name: NAME, part: 'base', stage: 'bake', status: 'done', by: 'ann' }),
  };
}

type Base = ReturnType<typeof baseOf>;

const saying = (says: object) => {
  const extensions = [installed(says)];
  return () => ({ ...INSTALLED(), ...broughtBy(extensions, []), extensions });
};

async function approved({ found, approve }: Base) {
  await found('taste', 'pass');
  await approve('Good');
}

/** The bakery with its base finished, and then on a computer whose extension says something else. */
async function finishedBefore(other: object, first: object = {}, finish: (base: Base) => Promise<unknown> = approved) {
  const { root, asking, end } = bakery(saying(first));
  ends.push(end);
  put(root, 'art/lantern-0/base.txt', 'Flour');
  const { workflow } = await asking.handIn({ name: NAME, part: 'base', files: ['art/lantern-0/base.txt'], by: 'ann' });
  const revision = workflow?.steps.find(({ id }) => id === 'base.bake')?.revision ?? '';
  await finish(baseOf(asking, revision));
  const here = new Here([{ id: 'bakery', folder: root }], saying(other), root);
  ends.push(() => {
    here.close();
  });
  const later = new Asking(here, 'bakery');
  return { root, later, ...baseOf(later, revision) };
}

test.each([
  ['says it in other words', { version: '2.0.0', validations: [{ ...taste, name: 'Flavor', proves: 'It is good.' }] }],
  ['asks for evidence', { validations: [{ ...taste, evidence: true }] }],
  ['adds one that is optional', { validations: [taste, { ...look, required: false }] }],
  ['removes one', { validations: [] }],
])('an extension that %s opens nothing', async (_, other) => {
  const { show } = await finishedBefore(other);
  expect(await show()).toMatchObject({ workflowProgress: 'done', needs: [] });
});

test('a validation that is required from now on has to run, and then only its result has to be reviewed', async () => {
  const { show, found, approve } = await finishedBefore({ validations: [taste, look] });
  const lacking = { why: 'no result', validations: ['look'] };
  expect(await show()).toMatchObject({ workflowProgress: 'in review', reopened: lacking, needs: ['Needs Look'] });
  await expect(approve('Fine')).rejects.toThrow('needs Look\nRecord the missing result yourself');

  await found('look', 'fail', 'Flat');
  expect((await show())?.workflowProgress).toBe('needs changes');
  await found('look', 'pass', 'Round');
  const unseen = { why: 'not seen', validations: ['look'] };
  expect(await show()).toMatchObject({ workflowProgress: 'in review', reopened: unseen });

  await approve('Round indeed');
  const step = await show();
  expect(step).toMatchObject({ workflowProgress: 'done', review: { finding: 'Round indeed' } });
  expect(step?.earlier).toMatchObject([{ review: { finding: 'Good' }, results: [{ validation: 'taste' }] }]);
});

test('what was reviewed stays so when it passes again, but not after a fail', async () => {
  const { show, found, approve } = await finishedBefore({});
  await found('taste', 'pass', 'Still sweet');
  expect((await show())?.workflowProgress).toBe('done');
  await found('taste', 'fail', 'Stale');
  expect((await show())?.workflowProgress).toBe('needs changes');
  await found('taste', 'pass', 'Sweet again');
  expect(await show()).toMatchObject({
    workflowProgress: 'in review',
    reopened: { why: 'not seen', validations: ['taste'] },
  });
  await approve('Sweet');
  expect((await show())?.workflowProgress).toBe('done');
});

test('a property that is required from now on needs a value and nobody to review it', async () => {
  const { later, show } = await finishedBefore({ properties: [topping], stages: topped });
  expect(await show()).toMatchObject({ workflowProgress: 'in review', needs: ['Needs a choice for Topping'] });
  await later.set({ name: NAME, properties: { 'cakes/topping': 'cream' } });
  expect((await show())?.workflowProgress).toBe('done');
});

test('an approval counts by the rules of its time, and the next one by those of today', async () => {
  const { show, found, approve } = await finishedBefore(
    typeWith({ by: ['person'], open_results: 'block' }),
    typeWith({ by: ['person', 'agent'], open_results: 'allowed' }),
    async (base) => {
      await base.found('taste', 'open');
      await base.approve('Good enough', 'agent');
    },
  );
  expect(await show()).toMatchObject({ workflowProgress: 'done', needs: [] });

  await found('taste', 'open', 'Too sweet?');
  expect(await show()).toMatchObject({ workflowProgress: 'in review', needs: ['Taste is still open'] });
  await expect(approve('Fine', 'agent')).rejects.toThrow('must be by person');
  await expect(approve('Fine')).rejects.toThrow('Taste is still open');
});

test('a step that was moved to done stays so when its stage needs an approval, until it gets other files', async () => {
  const byHand = { stages: [{ ...bake, approval: null }, pack], validations: [] };
  const { root, later, show } = await finishedBefore({ validations: [] }, byHand, ({ finish }) => finish());
  expect((await show())?.workflowProgress).toBe('done');
  put(root, 'art/lantern-0/more.txt', 'Sugar');
  await later.handIn({ name: NAME, part: 'base', stage: 'bake', files: ['art/lantern-0/more.txt'], by: 'ann' });
  expect((await show())?.workflowProgress).toBe('in review');
});
