/** The validations that a project brings itself, in its `validations.json`. */
import { afterEach, expect, test } from 'vitest';
import { PROPERTIES, VALIDATIONS } from '#backend/files/places.ts';
import { addProject } from '#backend/files/sample.ts';
import { bakery, EXTENSION, eventsIn, findsWith, put } from '#backend/calls/sample.ts';
import { Working } from '#backend/calls/sample-steps.ts';

const COLORS = {
  id: 'colors',
  name: 'Colors',
  proves: 'Only our colors.',
  types: ['cakes/cake'],
  stages: ['cakes/bake'],
  on: ['part'],
  method: 'manual',
  required: true,
  evidence: false,
};
const BASE = { name: 'Lantern lantern-0', part: 'base', stage: 'bake' };
let end = () => {};
afterEach(() => {
  end();
});

/** The base in review, in a project that says this in its file. */
async function reviewing(says: string, properties?: object) {
  const made = bakery();
  ({ end } = made);
  const { root, here, asking } = made;
  put(root, VALIDATIONS, says);
  if (properties) put(root, PROPERTIES, JSON.stringify(properties));
  await here.look('bakery');
  const working = new Working(asking);
  const revision = await working.send(BASE, ['base.txt']);
  const notices = async () => (await asking.project()).notices.join('\n');
  return { root, here, asking, working, revision, notices };
}
const listed = (...validations: object[]) => JSON.stringify({ format: 1, validations });

test('one of the project counts like one of the extension', async () => {
  const { asking, working, revision, notices } = await reviewing(listed(COLORS));
  expect(await notices()).not.toContain(VALIDATIONS);
  await working.taste(BASE, revision);
  await expect(working.review(BASE, revision)).rejects.toThrow('Needs Colors');
  await asking.result({ ...BASE, revision, validation: 'colors', outcome: 'fail', finding: 'Pink' });
  await expect(working.review(BASE, revision)).rejects.toThrow('Colors failed');
  await asking.result({ ...BASE, revision, validation: 'Colors', outcome: 'pass', finding: 'Ours' });
  await working.review(BASE, revision);
  const step = await working.step(BASE.name, 'base.bake');
  expect(step?.workflowProgress).toBe('done');
  expect(step?.validations.map(({ id, outcome }) => [id, outcome])).toEqual([
    ['taste', 'pass'],
    ['project.validations/colors', 'pass'],
  ]);
  const { row } = await asking.show({ name: BASE.name });
  const failed = eventsIn(await asking.find({ tab: `${row.id}/activity`, words: 'Colors failed', take: 1 }));
  expect(failed.map(({ says }) => says)).toEqual(['base, bake: Colors failed']);
});

test('it can have the ID of one of the extension, and then nobody has to guess which is meant', async () => {
  const { asking, revision } = await reviewing(listed({ ...COLORS, id: 'taste', name: 'Our taste' }));
  const said = { ...BASE, revision, outcome: 'pass', finding: 'Sweet' } as const;
  await expect(asking.result({ ...said, validation: 'taste' })).rejects.toThrow(
    'Specify one by ID: cakes/taste, project.validations/taste',
  );
  await asking.result({ ...said, validation: 'project.validations/taste' });
  expect((await asking.validation({})).validations.map(({ id }) => id)).toEqual([
    'cakes/taste',
    'project.validations/taste',
  ]);
});

test('it is listed with what it is for and the files that explain it', async () => {
  const picture = 'glopper/validations/colors.png';
  const { root, here, asking, notices } = await reviewing(listed({ ...COLORS, files: ['validations/colors.png'] }));
  expect(await notices()).toContain('Validation colors: missing validations/colors.png');
  put(root, picture, 'A picture');
  await here.look('bakery');
  expect(await notices()).not.toContain(VALIDATIONS);
  const [found] = (await asking.validation({ name: 'colors' })).validations;
  expect(found).toMatchObject({
    id: 'colors',
    properties: { 'applies-to': ['cakes/cake'], stage: ['bake'], method: ['manual'], 'comes-from': ['project'] },
    files: [picture],
  });
  const { choices } = await asking.choices({ properties: ['applies-to'] });
  expect(choices).toEqual({ 'applies-to': ['cakes/cake'] });
});

test('one that also names what this computer lacks has no mistake', async () => {
  const both = { ...COLORS, types: ['cakes/cake', 'flags/flag'], stages: ['cakes/bake', 'flags/sew'] };
  const { asking, working, notices, root, here } = await reviewing(
    listed(both, { ...both, id: 'sewn', types: ['flags/flag'] }),
  );
  expect(await notices()).toContain('unknown type flags/flag');
  addProject(root, 'cakes', 'flags');
  await here.look('bakery');
  expect(await notices()).not.toContain(VALIDATIONS);
  expect((await asking.validation({})).validations).toHaveLength(3);
  expect((await working.step(BASE.name, 'base.bake'))?.validations.map(({ name }) => name)).toEqual([
    'Taste',
    'Colors',
  ]);
});

test('its filter can ask for a property of the project', async () => {
  const season = { id: 'season', name: 'Season', kind: 'choice', types: { asset: 'saved' } };
  const properties = [{ ...season, choices: [{ id: 'winter', name: 'Winter' }] }];
  const own = [
    { ...COLORS, filter: { season: 'winter' } },
    { ...COLORS, id: 'snow', filter: { season: 'summer' } },
  ];
  const { asking, working, notices } = await reviewing(listed(...own), { format: 3, properties });
  const applied = async () => (await working.step(BASE.name, 'base.bake'))?.validations.map(({ id }) => id);
  expect(await notices()).toContain('Colors: unknown choice summer in season, so use winter');
  expect(await applied()).toEqual(['taste']);
  await asking.set({ name: BASE.name, properties: { season: 'winter' } });
  expect(await applied()).toEqual(['taste', 'project.validations/colors']);
});

test('one that looks only at its own step never makes a stage look at less', async () => {
  const stages = ['sketch', 'shape', 'smooth'];
  const made = bakery(
    findsWith('', {
      stages: stages.map((id) => Object.assign({}, EXTENSION.stages[0], { id, name: id })),
      types: [{ ...EXTENSION.types[0], stages, optional: undefined }],
      tools: [],
      validations: [],
    }),
  );
  ({ end } = made);
  const { root, here, asking } = made;
  const own = { ...COLORS, on: ['whole'], required: false, looks_at: 'step' };
  put(root, VALIDATIONS, listed({ ...own, stages: stages.map((id) => `cakes/${id}`) }));
  await here.look('bakery');
  await asking.add({ type: 'asset', assetType: 'cake', name: 'Fox', folder: 'art/fox', by: 'ann' });
  const working = new Working(asking);
  const finish = (stage: string, says: string) => {
    put(root, `art/fox/${stage}.txt`, says);
    return working.finish({ name: 'Fox', stage }, [`art/fox/${stage}.txt`]);
  };
  for (const stage of stages) await finish(stage, 'First');
  await finish('sketch', 'Second');
  await finish('shape', 'First');
  expect((await working.step('Fox', 'smooth'))?.workflowProgress).toBe('changed');
});

const UNKNOWN = listed({ ...COLORS, stages: ['cakes/fry'] });
const OTHER_STEP = listed({ ...COLORS, required: false, stages: ['cakes/pack'], tools: ['oven'] });
test.each([
  ['names a stage that is not there', UNKNOWN, `until this is fixed: ${VALIDATIONS}: Colors: unknown stage cakes/fry`],
  ['has a mistake in an optional one for another step', OTHER_STEP, 'Colors: unknown tool oven'],
  ['is no JSON', '<<<<<<< HEAD', VALIDATIONS],
])('while its file %s, every step only misses Done', async (_, says, wrong) => {
  const { working, revision, notices } = await reviewing(says);
  expect(await notices()).toContain(wrong);
  await working.taste(BASE, revision);
  await expect(working.review(BASE, revision)).rejects.toThrow(`Fix this in ${VALIDATIONS} first: `);
  await working.review(BASE, revision, 'needs changes');
});
