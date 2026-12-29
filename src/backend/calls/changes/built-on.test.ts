/** What a finished step is built on, so what of it opens it again. */
import { afterEach, expect, test } from 'vitest';
import { EXTENSION, INSTALLED, installed } from '#backend/cache/sample-extension.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import { bakery } from '#backend/calls/sample.ts';
import { THEO, Working } from '#backend/calls/sample-steps.ts';
import { put } from '#backend/files/sample.ts';

const [bake] = EXTENSION.stages;
const [taste] = EXTENSION.validations;
const STAGES = ['sketch', 'shape'];
const alike = { ...taste, id: 'alike', name: 'Alike', stages: ['shape'], on: ['whole', 'part'] };
const SAYS = {
  stages: STAGES.map((id) => Object.assign({}, bake, { id, name: id })),
  types: [{ ...EXTENSION.types[0], stages: STAGES, optional: undefined }],
  tools: [],
  validations: [alike],
};

const ends: (() => void)[] = [];
afterEach(() => {
  for (const end of ends.splice(0).toReversed()) end();
});

const saying = (says: object) => {
  const extensions = [installed(says)];
  return () => ({ ...INSTALLED(), ...broughtBy(extensions, []), extensions });
};

/** A fox without any files, and what can be done with it. */
async function newFox(says: object) {
  const { root, asking, end } = bakery(saying(says));
  ends.push(end);
  const { row } = await asking.add({ type: 'asset', assetType: 'cake', name: 'Fox', folder: 'art/fox', by: 'ann' });
  const name = row.id;
  const working = new Working(asking);
  const at = (id: string) => {
    const [stage = '', part] = id.split('.').toReversed();
    return { name, stage, ...(part !== undefined && { part }) };
  };
  const approve = async (id: string) => {
    const { revision = '', needs = [] } = (await working.step(name, id)) ?? {};
    for (const validation of needs.map((one) => one.replace('Needs ', '').toLowerCase()))
      await asking.result({ ...at(id), revision, validation, outcome: 'pass', finding: 'Tried', by: 'Cy' });
    await asking.move({ ...at(id), revision, status: 'done', note: 'Good', ...THEO });
  };
  const make = async (id: string, text: string) => {
    const file = `art/fox/${id}.txt`;
    put(root, file, text);
    await working.send(at(id), [file]);
    await approve(id);
  };
  const progress = async () =>
    Object.fromEntries((await working.progress(name)).slice(1).map((one) => one.split(': ')));
  return { name, root, asking, working, progress, approve, make };
}

test('a sketch of one part opens only that part and later the whole, and one of the whole every part', async () => {
  const { name, asking, progress, approve, make } = await newFox(SAYS);
  for (const part of ['head', 'body']) await asking.addPart({ name, part, stages: ['shape'] });
  for (const id of ['sketch', 'head.shape', 'body.shape', 'shape']) await make(id, 'The first one');

  await asking.setPart({ name, part: 'head', stages: STAGES });
  await make('head.sketch', 'The face');
  await approve('sketch');
  expect(await progress()).toEqual({
    sketch: 'done',
    'head.sketch': 'done',
    'head.shape': 'changed',
    'body.shape': 'done',
    shape: 'waiting',
  });

  await make('head.shape', 'Oval');
  expect(await progress()).toMatchObject({ 'body.shape': 'done', shape: 'changed' });
  await approve('shape');
  await make('sketch', 'From the side');
  expect(await progress()).toMatchObject({ 'body.shape': 'changed', shape: 'waiting' });
});
