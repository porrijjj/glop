/** What becomes of a step that is Done when more is required of it, or something is found again. */
import { afterEach, expect, test } from 'vitest';
import { EXTENSION, INSTALLED, installed } from '#backend/cache/sample-extension.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import { Asking } from '#backend/calls/ask-all.ts';
import { Here } from '#backend/calls/here.ts';
import { bakery } from '#backend/calls/sample.ts';
import { put } from '#backend/files/sample.ts';

const NAME = 'Lantern lantern-0';
const [taste] = EXTENSION.validations;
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
    found: (validation: string, outcome: 'pass' | 'fail', finding = 'Tried') =>
      asking.result({ ...about, validation, outcome, finding }),
    approve: (finding: string) =>
      asking.review({ ...about, verdict: 'approved', finding, by: 'Theo', userType: 'person' }),
  };
}

/** The bakery with its base approved, and then on a computer whose extension says something else. */
async function approvedBefore(other: object) {
  const { root, asking, end } = bakery();
  ends.push(end);
  put(root, 'art/lantern-0/base.txt', 'Flour');
  const { workflow } = await asking.handIn({ name: NAME, part: 'base', files: ['art/lantern-0/base.txt'], by: 'ann' });
  const revision = workflow?.steps.find(({ id }) => id === 'base.bake')?.revision ?? '';
  const before = baseOf(asking, revision);
  await before.found('taste', 'pass');
  await before.approve('Good');
  const extensions = [installed(other)];
  const here = new Here(
    [{ id: 'bakery', folder: root }],
    () => ({ ...INSTALLED(), ...broughtBy(extensions, []), extensions }),
    root,
  );
  ends.push(() => {
    here.close();
  });
  const later = new Asking(here, 'bakery');
  return { later, ...baseOf(later, revision) };
}

test.each([
  ['says it in other words', { version: '2.0.0', validations: [{ ...taste, name: 'Flavor', proves: 'It is good.' }] }],
  ['asks for evidence', { validations: [{ ...taste, evidence: true }] }],
  ['adds one that is optional', { validations: [taste, { ...look, required: false }] }],
  ['removes one', { validations: [] }],
])('an extension that %s opens nothing', async (_, other) => {
  const { show } = await approvedBefore(other);
  expect(await show()).toMatchObject({ workflowProgress: 'done', needs: [] });
});

test('a validation that is required from now on has to run, and then only its result has to be reviewed', async () => {
  const { show, found, approve } = await approvedBefore({ validations: [taste, look] });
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
  const { show, found, approve } = await approvedBefore({});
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
  const { later, show } = await approvedBefore({ properties: [topping], stages: topped });
  expect(await show()).toMatchObject({ workflowProgress: 'in review', needs: ['Needs a choice for Topping'] });
  await later.set({ name: NAME, properties: { 'cakes/topping': 'cream' } });
  expect((await show())?.workflowProgress).toBe('done');
});
