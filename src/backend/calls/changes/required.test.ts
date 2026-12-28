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
    ask: () =>
      asking.review({ ...about, verdict: 'needs changes', finding: 'Too flat', by: 'Theo', userType: 'person' }),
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
  first: object = {},
  finish: (base: Base) => Promise<unknown> = approved,
  properties: Record<string, string | null> = {},
) {
  const { root, asking, end } = bakery(saying(first));
  ends.push(end);
  put(root, 'art/lantern-0/base.txt', 'Flour');
  const { workflow } = await asking.handIn({ name: NAME, part: 'base', files: ['art/lantern-0/base.txt'], by: 'ann' });
  const revision = workflow?.steps.find(({ id }) => id === 'base.bake')?.revision ?? '';
  await asking.set({ name: NAME, properties });
  await finish(baseOf(asking, revision));
  const later = elsewhere(root, other);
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

test('a validation that is required from now on opens nothing until the files change', async () => {
  const { root, later, show, found } = await finishedBefore({ validations: [taste, look] });
  const step = await show();
  expect(step).toMatchObject({ workflowProgress: 'done', needs: [] });
  expect(step?.validations.find(({ id }) => id === 'look')).toMatchObject({ results: [] });

  await found('look', 'pass', 'Round');
  expect((await show())?.workflowProgress).toBe('done');
  await found('look', 'fail', 'Flat');
  expect((await show())?.workflowProgress).toBe('needs changes');

  put(root, 'art/lantern-0/base.txt', 'Rye');
  const files = ['art/lantern-0/base.txt'];
  await later.handIn({ name: NAME, part: 'base', stage: 'bake', files, by: 'ann' });
  const again = baseOf(later, String((await show())?.revision));
  await again.found('taste', 'pass');
  await expect(again.approve('Fine')).rejects.toThrow('needs Look\nRecord the missing result yourself');
  await again.found('look', 'pass', 'Round again');
  await again.approve('Good again');
  expect((await again.show())?.workflowProgress).toBe('done');
});

test('a tag that somebody adds after the approval opens the step for everything that is required by then', async () => {
  const forSmall = { ...look, filter: { tags: 'cakes/small' } };
  const smell = { ...taste, id: 'smell', name: 'Smell' };
  const other = { validations: [taste, forSmall, smell] };
  const { later, show, found, approve } = await finishedBefore(other, {}, approved, { tags: null });
  expect((await show())?.workflowProgress).toBe('done');

  await later.set({ name: NAME, properties: { tags: ['cakes/small'] } });
  const lacking = { why: 'no result', validations: ['look', 'smell'] };
  expect(await show()).toMatchObject({ workflowProgress: 'in review', reopened: lacking });
  await found('look', 'pass');
  await expect(approve('Fine')).rejects.toThrow('needs Smell');
  await found('smell', 'pass');
  expect(await show()).toMatchObject({ workflowProgress: 'in review', reopened: { why: 'not seen' } });
  await approve('Small indeed');
  expect((await show())?.workflowProgress).toBe('done');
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

test('a property that is required from now on opens nothing, but losing its value does', async () => {
  const { show } = await finishedBefore({ properties: [topping], stages: topped });
  expect(await show()).toMatchObject({ workflowProgress: 'done', needs: [] });

  const before = await finishedBefore({ properties: [topping], stages: topped }, { properties: [topping] }, approved, {
    'cakes/topping': 'cream',
  });
  expect((await before.show())?.workflowProgress).toBe('done');
  await before.later.set({ name: NAME, properties: { 'cakes/topping': null } });
  expect(await before.show()).toMatchObject({ workflowProgress: 'in review', needs: ['Needs a choice for Topping'] });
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

test.each([
  ['', true, []],
  [' that is optional', false, []],
  [' after an approval', true, ['approve']],
] as const)('a move to done counts no longer once somebody asked for changes%s', async (_, required, first) => {
  const byHand = { stages: [{ ...bake, approval: null }, pack], validations: [] };
  const later = await finishedBefore({ validations: [{ ...look, required }] }, byHand, ({ finish }) => finish());
  await later.found('look', 'pass');
  await Promise.all(first.map((how) => later[how]('Good')));
  expect((await later.show())?.workflowProgress).toBe('done');
  await later.ask();
  await later.found('look', 'pass', 'Tried again');
  expect((await later.show())?.workflowProgress).toBe('in review');
  await later.approve('Better');
  expect((await later.show())?.workflowProgress).toBe('done');
});

const about = (stage: string) => ({ name: 'Pie', stage });

/** A pie with nothing but its two stages, which somebody finishes one after the other. */
function pieOf(root: string, asking: Asking) {
  const revision = async (stage: string) =>
    (await asking.show({ name: 'Pie' })).workflow?.steps.find(({ id }) => id === stage)?.revision ?? '';
  return {
    show: async () => {
      const { row, workflow } = await asking.show({ name: 'Pie' });
      const steps = workflow?.steps.map(({ id, workflowProgress }) => [id, workflowProgress] as const) ?? [];
      return {
        status: String(row.status),
        progress: Object.fromEntries(Object.entries(row.properties))['progress'],
        ...Object.fromEntries(steps),
      };
    },
    handIn: async (stage: string, words: string) => {
      put(root, `art/pie/${stage}.txt`, words);
      await asking.handIn({ ...about(stage), files: [`art/pie/${stage}.txt`], by: 'ann' });
    },
    approve: async (stage: string) =>
      asking.review({
        ...about(stage),
        revision: await revision(stage),
        verdict: 'approved',
        finding: 'Good',
        by: 'Theo',
        userType: 'person',
      }),
    move: (stage: string, status: string) => asking.move({ ...about(stage), status, by: 'ann' }),
    plan: () => asking.plan(about('pack')),
    unplan: () => asking.unplan(about('pack')),
  };
}

async function pieBefore(says: object) {
  const { root, asking, end } = bakery(saying(says));
  ends.push(end);
  await asking.add({ name: 'Pie', type: 'asset', assetType: 'cake', folder: 'art/pie' });
  return { root, ...pieOf(root, asking) };
}

const ship = { ...pack, id: 'ship', name: 'Ship' };
const shipped = { stages: [bake, pack, ship], types: [{ ...cake, stages: ['bake', 'pack', 'ship'] }] };

test('a stage that its type got since keeps nothing finished open, until the files change', async () => {
  const { root, handIn, approve } = await pieBefore({});
  await handIn('bake', 'Apples');
  await approve('bake');
  const later = pieOf(root, elsewhere(root, shipped));
  expect(await later.show()).toMatchObject({ status: 'done', progress: 1, bake: 'done', ship: 'to do' });
  await later.handIn('bake', 'Pears');
  await later.approve('bake');
  expect(await later.show()).toMatchObject({ status: 'in progress', bake: 'done', ship: 'to do' });
});

test('a stage that its type got since is still to do when a stage goes that nobody finished', async () => {
  const { root, handIn, approve, plan } = await pieBefore({});
  await plan();
  await handIn('bake', 'Apples');
  await approve('bake');
  const later = pieOf(root, elsewhere(root, shipped));
  expect(await later.show()).toMatchObject({ status: 'in progress', bake: 'done' });
  await later.unplan();
  expect(await later.show()).toMatchObject({ status: 'in progress', bake: 'done', ship: 'to do' });
  await later.handIn('ship', 'A van');
  await later.approve('ship');
  expect(await later.show()).toMatchObject({ status: 'done', ship: 'done' });
});

test('a step that was moved to done has changed with an earlier stage once its stage needs an approval', async () => {
  const { root, handIn, approve, move, show } = await pieBefore({ stages: [bake, { ...pack, approval: null }] });
  await handIn('bake', 'Apples');
  await approve('bake');
  await handIn('pack', 'A box');
  await move('pack', 'done');
  expect(await pieOf(root, elsewhere(root, {})).show()).toMatchObject({ status: 'done', pack: 'done' });

  await handIn('bake', 'Pears');
  await approve('bake');
  expect(await show()).toMatchObject({ status: 'done', pack: 'done' });
  const later = pieOf(root, elsewhere(root, {}));
  expect(await later.show()).toMatchObject({ status: 'in review', pack: 'changed' });
  await later.approve('pack');
  expect(await later.show()).toMatchObject({ status: 'done', pack: 'done' });
});

test('an approval counts no longer once somebody moved its step back', async () => {
  const { root, handIn, approve } = await pieBefore({});
  await handIn('bake', 'Apples');
  await approve('bake');
  await pieOf(root, elsewhere(root, { stages: [{ ...bake, approval: null }, pack], validations: [] })).move(
    'bake',
    'to do',
  );
  const later = pieOf(root, elsewhere(root, {}));
  expect(await later.show()).toMatchObject({ bake: 'in review' });
  await later.approve('bake');
  expect(await later.show()).toMatchObject({ bake: 'done' });
});
