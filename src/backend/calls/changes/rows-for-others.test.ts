/** Validations and tools that one extension brings for types of another one. */
import { afterEach, expect, test } from 'vitest';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { extensionIn } from '#backend/files/extension.ts';
import { bakery, EXTENSION, INSTALLED, putProject } from '#backend/calls/sample.ts';
import { NEEDED } from '#backend/files/sample.ts';
import { Working } from '#backend/calls/sample-steps.ts';

const { format, needs, validations, tools } = EXTENSION;
const [taste] = validations;
const [mixer] = tools;
const FOR_CAKES = { types: ['cakes/cake'], stages: ['cakes/bake'] };
const ICING = {
  format,
  id: 'icing',
  name: 'Icing',
  version: '1.0.0',
  about: 'Ice cakes.',
  needs: [...needs, { id: 'cakes', version: '1.0.0' }],
  validations: [{ ...taste, ...FOR_CAKES, id: 'colors', name: 'Colors' }],
  tools: [{ ...mixer, ...FOR_CAKES, id: 'brush', name: 'Brush' }],
};
const BASE = { name: 'Lantern lantern-0', part: 'base', stage: 'bake' };
const cakes = INSTALLED().extensions;
const icing = (other: object = {}) =>
  extensionIn('icing', '/made-up/icing', JSON.stringify({ ...ICING, ...other }), cakes);

let end = () => {};
afterEach(() => {
  end();
});

/** The base in review, in a project that lists both, on a computer with these besides Cakes. */
async function reviewing(...others: InstalledExtension[]) {
  let extensions = [...cakes, ...others];
  const made = bakery(() => ({ ...INSTALLED(), extensions }));
  ({ end } = made);
  const { root, here, asking } = made;
  const list = async (...ids: string[]) => {
    putProject(root, { extensions: [...NEEDED, ...ids.map((id) => ({ id, version: '1.0.0' }))] });
    await here.look('bakery');
  };
  const has = async (...now: InstalledExtension[]) => {
    extensions = [...cakes, ...now];
    await here.look('bakery');
  };
  await list('cakes', 'icing');
  const working = new Working(asking);
  const revision = await working.send(BASE, ['base.txt']);
  await working.taste(BASE, revision);
  const step = () => working.step(BASE.name, 'base.bake');
  return { asking, working, revision, list, has, step, review: () => working.review(BASE, revision) };
}

test('they count like those of its own extension, and only go away with the one that brings them', async () => {
  const { asking, revision, list, step, review } = await reviewing(icing());
  expect((await asking.project()).notices.join('\n')).not.toMatch(/icing/iu);
  await expect(review()).rejects.toThrow('Needs Colors');
  await asking.result({ ...BASE, revision, validation: 'colors', outcome: 'fail', finding: 'Pink' });
  await expect(review()).rejects.toThrow('Colors failed');
  await asking.result({ ...BASE, revision, validation: 'icing/colors', outcome: 'pass', finding: 'Ours' });
  await review();
  const done = await step();
  expect(done?.workflowProgress).toBe('done');
  expect(done?.validations.map(({ id, outcome }) => [id, outcome])).toEqual([
    ['taste', 'pass'],
    ['icing/colors', 'pass'],
  ]);
  expect(done?.tools.map(({ id }) => id)).toEqual(['mixer', 'icing/brush']);
  const [found] = (await asking.validation({ name: 'Colors' })).validations;
  expect(found?.properties).toMatchObject({ 'applies-to': ['cakes/cake'], stage: ['bake'], 'comes-from': ['icing'] });

  await list('cakes');
  const without = await step();
  expect(without?.workflowProgress).toBe('done');
  expect(without?.validations.map(({ id }) => id)).toEqual(['taste']);
});

test.each([
  ['is missing', [], 'icing might add validations to this step. Extension icing isn’t installed'],
  [
    'is too old',
    [icing({ version: '0.9.0' })],
    'Icing might add validations to this step. This project needs Icing 1.0.0',
  ],
  ['cannot be read', [icing({ tabs: 3 })], 'might add validations to this step'],
  [
    'has a validation with a mistake',
    [icing({ validations: [{ ...taste, ...FOR_CAKES, id: 'colors', tools: ['oven'] }] })],
    'unknown tool oven',
  ],
])('while the one that brings them %s, nobody can set a step to Done', async (_, found, why) => {
  const { asking, working, revision, has, step, review, list } = await reviewing(...found);
  await expect(review()).rejects.toThrow(why);
  await working.review(BASE, revision, 'needs changes', 'Too dark');
  await asking.move({ ...BASE, status: 'in progress', by: 'ann' });
  await has(icing());
  const next = await working.send(BASE, ['base.txt']);
  await asking.result({ ...BASE, revision: next, validation: 'colors', outcome: 'pass', finding: 'Ours' });
  await working.taste(BASE, next);
  await working.review(BASE, next);
  await has(...found);
  expect((await step())?.workflowProgress).toBe('done');
  await list('cakes');
  expect((await step())?.workflowProgress).toBe('done');
});
