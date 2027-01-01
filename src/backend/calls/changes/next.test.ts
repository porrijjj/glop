/** Who has the next move on a step, an epic or a task. */
import { afterEach, beforeEach, expect, test } from 'vitest';
import { bakery, put } from '#backend/calls/sample.ts';

const FOX = { name: 'Fox' };
const bake = { ...FOX, stage: 'bake' };
const pack = { ...FOX, stage: 'pack' };

let its: ReturnType<typeof bakery>;
beforeEach(async () => {
  its = bakery();
  const { asking } = its;
  for (const name of ['Bo', 'Cy']) await asking.add({ type: 'user', name, userType: 'person' });
  await asking.add({
    ...FOX,
    type: 'asset',
    properties: { 'requested-by': 'ann', 'asset-type': 'cake' },
    folder: 'art/fox',
    by: 'Ann',
  });
  await asking.plan({ ...pack, after: ['bake'] });
});
afterEach(() => {
  its.end();
});

const stepOf = async (stage: string) => (await its.asking.show(FOX)).workflow?.steps.find(({ id }) => id === stage);
/** The names of whoever has the next move on a record, or on one of its steps. */
async function nextOn(name: string, stage?: string): Promise<(string | undefined)[]> {
  const { row, workflow, names } = await its.asking.show({ name });
  const step = workflow?.steps.find(({ id }) => id === stage)?.assignee;
  const ofStep = step && 'user' in step ? [step.user] : [];
  const { assignee }: Readonly<Record<string, unknown>> = row.properties;
  const all = stage === undefined ? [assignee ?? []].flat() : ofStep;
  return all.filter((id) => typeof id === 'string').map((id) => names[id]?.name);
}
const unnamedOf = async (stage: string) => (await stepOf(stage))?.unnamed;

/** With other words in the file each time. */
async function send(by: string, words: string, more: object = {}): Promise<string> {
  put(its.root, 'art/fox/fox.txt', words);
  await its.asking.attach({ ...bake, files: ['art/fox/fox.txt'], by });
  await its.asking.move({ ...bake, status: 'in review', by, ...more });
  return (await stepOf('bake'))?.revision ?? '';
}
const review = (by: string, revision: string, status: string, more: object = {}) =>
  its.asking.move({ ...bake, revision, status, note: 'Seen', by, ...more });

test('a step goes to whoever added it, then back and forth between whoever made and reviewed it', async () => {
  const { asking } = its;
  expect(await nextOn('Fox', 'bake')).toEqual(['Ann']);
  await asking.assign({ ...bake, user: 'Cy', by: 'Ann' });
  expect(await nextOn('Fox', 'bake')).toEqual(['Cy']);
  // Somebody else can make the move, and then it is made
  const first = await send('Bo', 'Flour');
  expect(await nextOn('Fox', 'bake')).toEqual(['Ann']);
  await asking.assign({ ...bake, user: 'Cy', by: 'Ann' });
  await review('Cy', first, 'needs changes');
  expect(await nextOn('Fox', 'bake')).toEqual(['Bo']);
  const second = await send('Bo', 'Rye');
  expect(await nextOn('Fox', 'bake')).toEqual(['Cy']);
  await asking.archiveUser({ name: 'Cy', by: 'Ann' });
  expect(await nextOn('Fox', 'bake')).toEqual(['Ann']);
  await review('Ann', second, 'done');
  expect([await nextOn('Fox', 'bake'), await nextOn('Fox', 'pack')]).toEqual([[], ['Ann']]);
  expect(await nextOn('Fox')).toEqual(['Ann']);
});

test('a step stays with whoever was named for it when it starts again, and otherwise goes back to who asked for a review', async () => {
  const { asking } = its;
  for (const status of ['in progress', 'to do']) {
    await review('Cy', await send('Ann', status), 'needs changes');
    await asking.assign({ ...bake, user: 'Bo', by: 'Cy' });
    await asking.move({ ...bake, status, by: 'Cy' });
    expect(await nextOn('Fox', 'bake')).toEqual(['Bo']);
  }
  await review('Cy', await send('Ann', 'Rye'), 'needs changes');
  await asking.move({ ...bake, status: 'in progress', by: 'Bo' });
  expect(await nextOn('Fox', 'bake')).toEqual(['Ann']);
});

test('whoever is named for a new asset has its first step', async () => {
  const { asking } = its;
  const owl = {
    type: 'asset',
    properties: { 'requested-by': 'ann', 'asset-type': 'cake' },
    name: 'Owl',
    folder: 'art/owl',
    by: 'Ann',
  };
  await asking.add({ ...owl, properties: { ...owl.properties, assignee: 'Cy' } });
  expect([await nextOn('Owl', 'bake'), await nextOn('Owl')]).toEqual([['Cy'], ['Cy']]);
});

test('whoever sets a status can name who is next, also on the step that follows', async () => {
  const revision = await send('Ann', 'Flour', { assignee: 'Cy' });
  expect(await nextOn('Fox', 'bake')).toEqual(['Cy']);
  await review('Cy', revision, 'done', { assignee: 'Bo' });
  await expect(its.asking.assign({ ...bake, user: 'Bo' })).rejects.toThrow('is Done and cannot have an assignee');
  expect(await nextOn('Fox', 'pack')).toEqual(['Bo']);
  await expect(its.asking.move({ ...FOX, status: 'canceled', note: 'Too dark', assignee: 'Bo' })).rejects.toThrow(
    /^Done and canceled work cannot have an assignee\. Omit --assignee$/u,
  );
});

test('nobody is asked to review what they made, and otherwise somebody has to be named', async () => {
  const { asking } = its;
  expect(await unnamedOf('bake')).toBeUndefined();
  await review('Cy', await send('Bo', 'Flour'), 'needs changes');
  await asking.attach({ ...bake, files: ['art/fox/fox.txt'], by: 'Cy' });
  await send('Cy', 'Rye');
  expect(await nextOn('Fox', 'bake')).toEqual(['Ann']);
  expect(await unnamedOf('bake')).toBeUndefined();
  await asking.move({ ...bake, status: 'in progress', by: 'Ann' });
  await send('Ann', 'Oats');
  expect(await nextOn('Fox', 'bake')).toEqual(['Ann']);
  expect(await unnamedOf('bake')).toMatch(/^Needs a reviewer who did not make it\. .* USER --stage bake$/u);
});

test('what is Done and not up to date goes to a reviewer, and to its maker once its own files are others', async () => {
  const { asking } = its;
  await review('Cy', await send('Bo', 'Flour'), 'done');
  put(its.root, 'art/fox/box.txt', 'Red');
  await asking.attach({ ...pack, files: ['art/fox/box.txt'], by: 'Bo' });
  await asking.move({ ...pack, status: 'in review', by: 'Bo' });
  const packed = await stepOf('pack');
  await asking.move({ ...pack, revision: packed?.revision, status: 'done', by: 'Cy' });
  await review('Cy', await send('Bo', 'Rye'), 'done');
  expect([(await stepOf('pack'))?.workflowProgress, await nextOn('Fox', 'pack')]).toEqual(['changed', ['Cy']]);
  put(its.root, 'art/fox/lid.txt', 'Red');
  await asking.attach({ ...pack, files: ['art/fox/lid.txt'], by: 'Bo' });
  expect(await nextOn('Fox', 'pack')).toEqual(['Bo']);
});

test('a task without anybody named is with whoever added it, and once it is over with nobody', async () => {
  const { asking } = its;
  const task = { type: 'task', properties: { 'requested-by': 'Cy' }, by: 'Bo' };
  await asking.add({ ...task, name: 'Sweep' });
  expect(await nextOn('Sweep')).toEqual(['Bo']);
  await asking.move({ name: 'Sweep', status: 'Doing', assignee: 'Ann', by: 'Bo' });
  expect(await nextOn('Sweep')).toEqual(['Ann']);
  for (const name of ['Ann', 'Bo']) await asking.archiveUser({ name, by: 'Cy' });
  expect((await asking.show({ name: 'Sweep' })).unnamed).toMatch(/^Needs an assignee\. .* USER$/u);
  await asking.move({ name: 'Sweep', status: 'Done', by: 'Cy' });
  await expect(asking.assign({ name: 'Sweep', user: 'Cy', by: 'Cy' })).rejects.toThrow('cannot have an assignee');
  expect(await nextOn('Sweep')).toEqual([]);
  expect(await asking.show({ name: 'Sweep' })).not.toHaveProperty('unnamed');
});
