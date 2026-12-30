/** What a mistake in a validation or a tool of an extension keeps people from, and what still works. */
import { afterEach, beforeEach, expect, test } from 'vitest';
import { EXTENSION, INSTALLED, installed } from '#backend/cache/sample-extension.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import { bakery } from '#backend/calls/sample.ts';
import { Working } from '#backend/calls/sample-steps.ts';

const [TASTE] = EXTENSION.validations;
const [MIXER] = EXTENSION.tools;
const [CAKE] = EXTENSION.types;
const [BAKE, PACK] = EXTENSION.stages;
/** A file that was made from itself. */
const LOOP = { path: 'loop.txt', sources: [{ path: 'loop.txt' }] };
/** With a tool that Taste needs. */
const byMixer = (other: object) => ({
  validations: [{ ...TASTE, tools: ['mixer'] }],
  tools: [{ ...MIXER, ...other }],
});
const NO_TOOL = { validations: [{ ...TASTE, required: false, tools: ['oven'] }] };
/** With a second type, whose stage the first one lacks, and tags that only the first one has. */
const withBread = (taste: object) => ({
  stages: [...EXTENSION.stages, { ...BAKE, id: 'knead' }],
  types: [CAKE, { ...CAKE, id: 'bread', name: 'Bread', stages: ['knead'], optional: undefined }],
  validations: [{ ...TASTE, ...taste }],
});
/** Nobody reviews what is baked, and Taste is for the other stage. */
const bakedAlone = (taste: object) => ({
  stages: [{ ...BAKE, approval: null }, PACK],
  validations: [{ ...TASTE, stages: ['pack'], ...taste }],
});
const BASE = { name: 'Lantern lantern-0', part: 'base', stage: 'bake' };
const DONE = 'base.bake: done';

let here = [installed()];
let project: ReturnType<typeof bakery>;
let working: Working;
beforeEach(() => {
  here = [installed()];
  const { types } = INSTALLED();
  project = bakery(() => ({ ...broughtBy(here, []), extensions: here, types }));
  working = new Working(project.asking);
});
afterEach(() => {
  project.end();
});

/** The extension says something else from now on. Gives what the project then says about it. */
async function saying(other: object): Promise<string> {
  here = [installed(other)];
  await project.here.look('bakery');
  return (await project.asking.project()).notices.join('\n');
}

test.each([
  ['a tool that is not there', NO_TOOL, 'Taste: unknown tool oven'],
  ['a tool with an unknown program', byMixer({ run: ['oven'] }), 'programs: unknown program oven'],
  ['a tool that decides with an unknown program', byMixer({ validate: ['oven'] }), 'programs: unknown program oven'],
  [
    'a tool that an unknown program prepares',
    { ...byMixer({}), prepare: [{ run: ['oven'], lock: 'oven.lock' }] },
    'programs: unknown program oven',
  ],
  ['a tool with a mistake in its files', byMixer({ files: [LOOP] }), 'Mixer: loop.txt cannot list itself'],
  ['a type that is not there', { validations: [{ ...TASTE, types: ['pie'] }] }, 'Taste: unknown type pie'],
  [
    'only another type, and a stage that is not there',
    withBread({ types: ['bread'], stages: ['knead', 'fry'] }),
    'Taste: unknown stage fry',
  ],
  [
    'no type, a stage of one and a choice of another',
    withBread({ types: undefined, stages: ['knead'], filter: { tags: 'cakes/small' } }),
    'Taste: choice cakes/small in tags does not apply to its types',
  ],
])('while a validation names %s, steps only miss Done', async (_, other, wrong) => {
  const revision = await working.send(BASE, ['base.txt']);
  await working.taste(BASE, revision, 'open');
  expect(await saying(other)).toContain(`Steps from Cakes cannot be set to Done until this is fixed: ${wrong}`);
  await expect(working.review(BASE, revision)).rejects.toThrow(`Fix this in Cakes first: ${wrong}`);
  await working.review(BASE, revision, 'needs changes');
});

test('a mistake also keeps a stage without a review from Done', async () => {
  await saying(bakedAlone({ tools: ['oven'] }));
  const own = { ...BASE, by: 'ann' };
  await project.asking.attach({ ...own, files: ['base.txt'] });
  await expect(project.asking.move({ ...own, status: 'done' })).rejects.toThrow('Fix this in Cakes first');
  await saying(bakedAlone({}));
  await project.asking.move({ ...own, status: 'done' });
});

test('what is Done stays Done', async () => {
  await working.finish(BASE, ['base.txt']);
  await saying(NO_TOOL);
  expect(await working.progress(BASE.name)).toContain(DONE);
});

test('nobody records a result for a validation with a mistake', async () => {
  const revision = await working.send(BASE, ['base.txt']);
  await saying(NO_TOOL);
  await expect(working.taste(BASE, revision)).rejects.toThrow('Cannot record a result for Taste. Fix this in Cakes');
});

test('a mistake in a tool that no validation names is only said', async () => {
  const revision = await working.send(BASE, ['base.txt']);
  const notices = await saying({ validations: [], tools: [{ ...MIXER, run: ['oven'] }] });
  expect(notices).toMatch(/^Cakes: .*unknown program oven/mu);
  await working.review(BASE, revision);
  expect(await working.progress(BASE.name)).toContain(DONE);
});
