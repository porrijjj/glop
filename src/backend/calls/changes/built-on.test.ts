/** What a finished step is built on, so what of it opens it again. */
import { afterEach, beforeAll, expect, test } from 'vitest';
import { EXTENSION, INSTALLED, installed } from '#backend/cache/sample-extension.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import { Asking } from '#backend/calls/ask-all.ts';
import { Here } from '#backend/calls/here.ts';
import { type Bakery, bakery } from '#backend/calls/sample.ts';
import { once } from '#backend/calls/sample-once.ts';
import { THEO, Working } from '#backend/calls/sample-steps.ts';
import { put, remove } from '#backend/files/sample.ts';

const [bake] = EXTENSION.stages;
const [taste] = EXTENSION.validations;
const STAGES = ['sketch', 'shape', 'smooth'];
const everywhere = { ...taste, on: ['whole', 'part'] };
const alike = { ...everywhere, id: 'alike', name: 'Alike', stages: ['shape'] };
/** Nothing in it depends on the sketch. */
const closed = { ...everywhere, id: 'closed', name: 'Closed', stages: ['shape', 'smooth'], looks_at: 'step' };
const SAYS = {
  stages: STAGES.map((id) => Object.assign({}, bake, { id, name: id })),
  types: [{ ...EXTENSION.types[0], stages: STAGES, optional: ['smooth'] }],
  tools: [],
  validations: [alike, closed],
};

const [first, second, third] = SAYS.stages;
/** Nobody reviews the shape. */
const UNREVIEWED = {
  stages: [first, { ...second, approval: null }, third],
  validations: [{ ...closed, stages: ['smooth'] }],
};

const ends: (() => void)[] = [];
afterEach(() => {
  for (const end of ends.splice(0).toReversed()) end();
});

const saying = (says: object) => {
  const extensions = [installed(says)];
  return () => ({ ...INSTALLED(), ...broughtBy(extensions, []), extensions });
};

/** The same project after an update of its extension. */
function updatedTo(root: string, says: object): Asking {
  const here = new Here([{ id: 'bakery', folder: root }], saying({ ...SAYS, ...says }), root);
  ends.push(() => {
    here.close();
  });
  return new Asking(here, 'bakery');
}

/** What can be done with the fox that is called `name` there. */
function foxIn({ root, asking }: Pick<Bakery, 'root' | 'asking'>, name: string) {
  const working = new Working(asking);
  const at = (id: string) => {
    const [stage = '', part] = id.split('.').toReversed();
    return { name, stage, ...(part !== undefined && { part }) };
  };
  const approve = async (id: string) => {
    const { revision = '', needs = [] } = (await working.step(name, id)) ?? {};
    for (const validation of needs.map((one) => one.replace('Needs ', '').toLowerCase()))
      await asking.result({ ...at(id), revision, validation, outcome: 'pass', finding: 'Tried', by: 'ann' });
    await asking.move({ ...at(id), revision, status: 'done', note: 'Good', ...THEO });
  };
  const make = async (id: string, text: string) => {
    const file = `art/fox/${id}.txt`;
    put(root, file, text);
    await working.send(at(id), [file]);
    await approve(id);
  };
  const progress = async (): Promise<unknown> =>
    Object.fromEntries((await working.progress(name)).slice(1).map((one) => one.split(': ')));
  return { name, root, asking, working, progress, approve, make };
}

async function added(project: Bakery): Promise<Fox> {
  const fox = { type: 'asset', assetType: 'cake', name: 'Fox', folder: 'art/fox', by: 'ann' };
  const { row } = await project.asking.add(fox);
  return foxIn(project, row.id);
}
type Fox = ReturnType<typeof foxIn>;

/** A fox without any files. */
async function newFox(says: object = SAYS): Promise<Fox> {
  const project = bakery(saying(says));
  const fox = await added(project);
  ends.push(project.end);
  return fox;
}

/** One whose stages are made in this order after `plan`. Each test that asks for it gets one of its own. */
function foxWith(stages: readonly string[], plan: (fox: Fox) => Promise<unknown>) {
  const { make, copy } = once(saying(SAYS), async () => {
    const project = bakery(saying(SAYS));
    const fox = await added(project);
    await plan(fox);
    for (const id of stages) await fox.make(id, 'The first one');
    return [project, fox.name];
  });
  beforeAll(make);
  return async (): Promise<Fox> => {
    const [project, name] = await copy();
    ends.push(project.end);
    return foxIn(project, name);
  };
}

const withShape = foxWith(['sketch', 'shape'], ({ name, asking }) => asking.plan({ name, stage: 'smooth' }));
const withParts = foxWith(['sketch', 'head.shape', 'body.shape', 'shape'], async ({ name, asking }) => {
  for (const part of ['head', 'body']) await asking.addPart({ name, part, stages: ['shape'] });
});
const withHead = foxWith(['head.sketch', 'sketch', 'head.shape', 'shape', 'smooth'], async ({ name, asking }) => {
  await asking.addPart({ name, part: 'head', stages: ['sketch', 'shape'] });
  await asking.plan({ name, stage: 'smooth' });
});

test('a sketch of one part opens only that part and later the whole', async () => {
  const { name, asking, progress, approve, make } = await withParts();
  await asking.setPart({ name, part: 'head', stages: ['sketch', 'shape'] });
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
  expect(await progress()).toMatchObject({ shape: 'done' });
});

test('a sketch of the whole opens every part', async () => {
  const { progress, make } = await withParts();
  await make('sketch', 'From the side');
  expect(await progress()).toMatchObject({ 'head.shape': 'changed', 'body.shape': 'changed', shape: 'waiting' });
});

test('what only looks at its own files stays when an earlier step but the one right before changed', async () => {
  const { name, root, asking, working, progress, approve, make } = await withShape();
  await make('smooth', 'The first one');

  await make('sketch', 'Bigger ears');
  expect(await working.step(name, 'shape')).toMatchObject({ workflowProgress: 'changed', needs: ['Needs Alike'] });
  await approve('shape');
  expect(await progress()).toEqual({ sketch: 'done', shape: 'done', smooth: 'done' });

  // An update never opens anything, also when it brings a validation that looks at all of them
  const updated = new Working(updatedTo(root, { validations: [{ ...alike, stages: STAGES }] }));
  expect(await updated.progress(name)).toEqual(['done', 'shape: done', 'sketch: done', 'smooth: done']);

  await make('sketch', 'Small ears');
  await make('shape', 'Rounder');
  expect(await working.step(name, 'smooth')).toMatchObject({
    workflowProgress: 'changed',
    since: { files: false, steps: ['shape'], others: ['sketch'] },
  });
  const { workflow } = await asking.show({ name, stage: 'smooth' });
  expect(workflow?.steps.map(({ id }) => id).toSorted()).toEqual(['shape', 'sketch', 'smooth']); // whose names it says
});

test.each<[string, object]>([
  ['asks for a tag that only came later', { validations: [alike, { ...closed, filter: { tags: ['cakes/small'] } }] }],
  ['needs no review of the shape', UNREVIEWED],
  ['begins with the shape', { types: [{ ...SAYS.types[0], stages: ['shape', 'sketch', 'smooth'] }] }],
])('nothing opens again when its extension %s, until the work changes', async (_, says) => {
  const { name, root, asking, working, approve, make } = await withHead();
  await make('sketch', 'Bigger ears');
  await approve('shape');
  await asking.set({ name, properties: { tags: ['small'] } });
  const done = ['done', 'head.shape: done', 'head.sketch: done', 'shape: done', 'sketch: done', 'smooth: done'];
  expect(await working.progress(name)).toEqual(done);

  const updated = updatedTo(root, says);
  const after = new Working(updated);
  expect(await after.progress(name)).toEqual(done);
  put(root, 'art/fox/paws.txt', 'Four');
  await updated.attach({ name, stage: 'smooth', files: ['art/fox/paws.txt'], by: 'ann' });
  expect(await after.progress(name)).toContain('smooth: changed');
});

test('a stage that an update puts before a finished one opens that only once somebody changes its work', async () => {
  const { name, root, make } = await withShape();
  await make('smooth', 'The first one');

  const updated = updatedTo(root, { types: [{ ...SAYS.types[0], stages: ['sketch', 'smooth', 'shape'] }] });
  const after = new Working(updated);
  const done = ['done', 'shape: done', 'sketch: done', 'smooth: done'];
  expect(await after.progress(name)).toEqual(done);
  const smooth = async () => {
    const its = { name, stage: 'smooth' };
    const revision = await after.send(its, ['art/fox/smooth.txt']);
    await updated.result({ ...its, revision, validation: 'closed', outcome: 'pass', finding: 'Tried', by: 'ann' });
    await after.review(its, revision);
  };
  await smooth(); // nothing in it is different
  expect(await after.progress(name)).toEqual(done);
  put(root, 'art/fox/smooth.txt', 'Another one');
  await smooth();
  expect(await after.progress(name)).toEqual(['in review', 'shape: changed', 'sketch: done', 'smooth: done']);
});

test.each<[string, string[], string[], string]>([
  ['is begun', [], ['sketch', 'smooth', 'shape'], 'smooth'],
  ['has other files than when it was done', ['smooth'], ['sketch', 'smooth', 'shape'], 'smooth'],
  ['comes after it from then on', ['smooth'], ['shape', 'sketch', 'smooth'], 'sketch'],
])('a finished shape stays done when an update moves a stage that %s', async (_, finished, stages, other) => {
  const { name, root, make } = await withShape();
  for (const id of finished) await make(id, 'The first one');
  put(root, `art/fox/${other}.txt`, 'Another one');
  const updated = updatedTo(root, { types: [{ ...SAYS.types[0], stages }] });
  await updated.attach({ name, stage: other, files: [`art/fox/${other}.txt`], by: 'ann' });
  expect(await new Working(updated).progress(name)).toContain('shape: done');
});

test('nobody reviews a shape, so whoever reviewed what is built on it hears when the sketch changed', async () => {
  const { name, root, asking, progress, approve, make } = await newFox({ ...SAYS, ...UNREVIEWED });
  const shaped = async () => {
    put(root, 'art/fox/shape.txt', 'Round');
    await asking.attach({ name, stage: 'shape', files: ['art/fox/shape.txt'], by: 'ann' });
    await asking.move({ name, stage: 'shape', status: 'done', by: 'ann' });
  };
  await asking.plan({ name, stage: 'smooth' });
  await make('sketch', 'The first one');
  await shaped();
  await make('smooth', 'The first one');
  expect(await progress()).toEqual({ sketch: 'done', shape: 'done', smooth: 'done' });
  await make('sketch', 'Bigger ears');
  expect(await progress()).toEqual({ sketch: 'done', shape: 'done', smooth: 'changed' });
  await approve('smooth');
  expect(await progress()).toMatchObject({ smooth: 'done' });
});

test('a result says how far it looked, so the same one is saved again once that is further', async () => {
  const { name, root, working, make } = await newFox();
  await make('sketch', 'The first one');
  await make('shape', 'The first one');
  const revision = await working.revision(name, 'shape');
  const passed = {
    name,
    stage: 'shape',
    revision,
    validation: 'closed',
    outcome: 'pass',
    finding: 'Tried',
    by: 'ann',
  } as const;
  const updated = updatedTo(root, { validations: [alike, { ...closed, looks_at: 'below' }] });
  expect((await updated.result(passed)).isNew).toBe(true);
  expect((await updated.result(passed)).isNew).toBe(false);
  await make('sketch', 'Bigger ears');
  expect((await working.step(name, 'shape'))?.needs).toEqual(['Needs Alike', 'Needs Closed']);
});

test('nobody can find anything out about an earlier file that is gone, unless they never look at it', async () => {
  const { name, root, asking, working, make } = await newFox();
  await make('sketch', 'The first one');
  put(root, 'art/fox/shape.txt', 'Round');
  await working.send({ name, stage: 'shape' }, ['art/fox/shape.txt']);
  remove(`${root}/art/fox/sketch.txt`);
  const found = { name, stage: 'shape', outcome: 'pass', finding: 'Tried', by: 'ann' } as const;
  const revision = await working.revision(name, 'shape');
  await expect(asking.result({ ...found, revision, validation: 'alike' })).rejects.toThrow(
    'Missing file art/fox/sketch.txt',
  );
  expect((await asking.result({ ...found, revision, validation: 'closed' })).isNew).toBe(true);
});

test('a review that waits for an earlier step says that it comes back, and does', async () => {
  const { name, root, asking, working, progress, make } = await newFox();
  await make('sketch', 'Fox');
  put(root, 'art/fox/shape.txt', 'Clay');
  const shape = { name, stage: 'shape' };
  const revision = await working.send(shape, ['art/fox/shape.txt']);
  await asking.move({ name, stage: 'sketch', status: 'in progress', note: 'No tail', by: 'Theo' });
  await expect(working.review(shape, revision, 'needs changes')).rejects.toThrow(/waiting for sketch\. .*In review/u);
  await make('sketch', 'Fox with a tail');
  expect(await progress()).toMatchObject({ shape: 'in review' });
});

test('a stage that holds one file now lets go of a step In review with two', async () => {
  const { name, root, asking, working } = await newFox();
  const sketch = { name, stage: 'sketch', by: 'ann' };
  const files = ['art/fox/front.txt', 'art/fox/side.txt'];
  for (const file of files) put(root, file, file);
  await working.send(sketch, files);

  const updated = updatedTo(root, { stages: SAYS.stages.map((one) => Object.assign({}, one, { holds: 'one' })) });
  const detaching = { ...sketch, files: ['side.txt'] };
  await expect(updated.detach(detaching)).rejects.toThrow('is In review, so its files');
  await expect(updated.move({ ...sketch, status: 'done', ...THEO })).rejects.toThrow('Correct this first in Fox');
  await updated.move({ ...sketch, status: 'in progress' });
  expect((await updated.detach(detaching)).removed).toEqual(files.slice(1));
  expect(await new Working(asking).progress(name)).toMatchObject({ 1: 'shape: waiting', 2: 'sketch: in progress' });
});
