/** What a mistake in a validation or a tool of an extension keeps people from, and what still works. */
import { afterEach, expect, test } from 'vitest';
import { EXTENSION, INSTALLED, installed } from '#backend/cache/sample-extension.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import { bakery } from '#backend/calls/sample.ts';
import { Working } from '#backend/calls/sample-steps.ts';

const [TASTE] = EXTENSION.validations;
const [MIXER] = EXTENSION.tools;
const [CAKE] = EXTENSION.types;
const [BAKE] = EXTENSION.stages;
/** A file that was made from itself. */
const LOOP = { path: 'loop.txt', sources: [{ path: 'loop.txt' }] };
/** With a tool that Taste needs. */
const byMixer = (other: object) => ({
  validations: [{ ...TASTE, tools: ['mixer'] }],
  tools: [{ ...MIXER, ...other }],
});
/** With a second type, which has a stage that the first one lacks. */
const withBread = (taste: object) => ({
  stages: [...EXTENSION.stages, { ...BAKE, id: 'knead' }],
  types: [CAKE, { ...CAKE, id: 'bread', name: 'Bread', stages: ['knead'], optional: undefined }],
  validations: [{ ...TASTE, ...taste }],
});
const BASE = { name: 'Lantern lantern-0', part: 'base', stage: 'bake' };
let end = () => {};
afterEach(() => {
  end();
});

/** The base in review, in a project whose extension says something else. */
async function reviewing(other: object) {
  const extensions = [installed(other)];
  const { types } = INSTALLED();
  const made = bakery(() => ({ ...broughtBy(extensions, []), extensions, types }));
  ({ end } = made);
  const { asking } = made;
  const working = new Working(asking);
  const revision = await working.send(BASE, ['base.txt']);
  return { asking, working, revision, notices: (await asking.project()).notices.join('\n') };
}

test.each([
  ['stage that is not there', { validations: [{ ...TASTE, stages: ['fry'] }] }, 'Taste: unknown stage fry'],
  ['type that is not there', { validations: [{ ...TASTE, types: ['pie'] }] }, 'Taste: unknown type pie'],
  ['tool with an unknown program', byMixer({ run: ['oven'] }), 'programs: unknown program oven'],
  ['tool that decides with an unknown program', byMixer({ validate: ['oven'] }), 'programs: unknown program oven'],
  [
    'tool that an unknown program prepares',
    { ...byMixer({}), prepare: [{ run: ['oven'], lock: 'oven.lock' }] },
    'programs: unknown program oven',
  ],
  ['tool with a mistake in its files', byMixer({ files: [LOOP] }), 'Mixer: loop.txt cannot list itself'],
  [
    'stage that only another of its types has',
    withBread({ types: ['cake', 'bread'], stages: ['knead'] }),
    'Taste: type cake has none of stages knead',
  ],
  [
    'stage that is not there, and no type',
    withBread({ types: undefined, stages: ['knead', 'fry'] }),
    'Taste: unknown stage fry',
  ],
  [
    'stage of a type that it does not name',
    withBread({ types: ['bread'], stages: ['knead', 'bake'] }),
    'Taste: stage bake is not in any of its types',
  ],
  ['tool that is not there', { validations: [{ ...TASTE, tools: ['oven'] }] }, 'Taste: unknown tool oven'],
])('while a required validation names a %s, its steps only miss Done', async (_, other, wrong) => {
  const { working, revision, notices } = await reviewing(other);
  expect(notices).toContain(`Some steps from Cakes cannot be set to Done until this is fixed: ${wrong}`);
  await expect(working.review(BASE, revision)).rejects.toThrow(`Fix this in Cakes first: ${wrong}`);
  await working.review(BASE, revision, 'needs changes');
});

test('nobody records a result for a validation with a mistake', async () => {
  const { working, revision } = await reviewing({ validations: [{ ...TASTE, tools: ['oven'] }] });
  await expect(working.taste(BASE, revision)).rejects.toThrow('Cannot record a result for Taste. Fix this in Cakes');
});

test.each([
  ['an optional validation', { validations: [{ ...TASTE, required: false, tools: ['oven'] }] }, 'unknown tool oven'],
  [
    'a tool that no validation needs',
    { validations: [], tools: [{ ...EXTENSION.tools[0], run: ['oven'] }] },
    'unknown program oven',
  ],
])('a mistake in %s is named, and keeps no step from Done', async (_, other, wrong) => {
  const { working, revision, notices } = await reviewing(other);
  expect(notices).toMatch(new RegExp(`^Cakes: .*${wrong}`, 'mu'));
  await working.review(BASE, revision);
  expect(await working.progress(BASE.name)).toContain('base.bake: done');
});
