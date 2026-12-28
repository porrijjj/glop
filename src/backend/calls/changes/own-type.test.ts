/** Work of a type that an extension brings, which goes through stages like an asset and is one of its own everywhere else. */
import { afterEach, beforeEach, expect, test } from 'vitest';
import { EXTENSION, INSTALLED, installed } from '#backend/cache/sample-extension.ts';
import { bakery, eventsIn } from '#backend/calls/sample.ts';
import { extensionIn } from '#backend/files/extension.ts';
import { put } from '#backend/files/sample.ts';
import { broughtBy } from '#backend/extensions/brought.ts';

const ORDER = {
  id: 'order',
  name: 'Order',
  many: 'Orders',
  icon: 'text',
  about: 'For one customer.',
  stages: ['bake', 'pack'],
  approval: { by: ['person'], open_results: 'allowed' },
};
const more = { types: [...EXTENSION.types, ORDER] };
const WEDDING = { type: 'order', name: 'Wedding', properties: { 'requested-by': 'Ann' }, by: 'ann' };

let project: ReturnType<typeof bakery>;
let here = [installed(more)];
beforeEach(async () => {
  here = [installed(more)];
  const { types } = INSTALLED();
  project = bakery(() => ({ ...broughtBy(here, []), extensions: here, types }));
  await project.asking.add(WEDDING);
});
afterEach(() => {
  project.end();
});

/** Hands in a file for its first stage and has that approved. */
async function bake(name: string) {
  const { asking, root } = project;
  const folder = `${(await asking.show({ name })).path}/made`;
  put(root, `${folder}/list.txt`, 'Three tiers');
  const { workflow, step } = await asking.handIn({ name, stage: 'bake', files: [`${folder}/list.txt`], by: 'ann' });
  const revision = workflow?.steps.find(({ id }) => id === step)?.revision;
  await asking.review({
    name,
    stage: 'bake',
    revision,
    verdict: 'approved',
    finding: 'Good',
    by: 'Theo',
    userType: 'person',
  });
  return folder;
}
const stepsOf = async (name: string) =>
  (await project.asking.show({ name })).workflow?.steps.map(
    ({ id, workflowProgress }) => `${id}: ${String(workflowProgress)}`,
  );

test('it goes through its stages with files in its own folder, and is found by its type', async () => {
  const { asking } = project;
  await bake('Wedding');
  expect(await stepsOf('Wedding')).toEqual(['bake: done', 'pack: to do']);
  const { row, problems } = await asking.show({ name: 'Wedding' });
  expect({ row, problems }).toMatchObject({ row: { type: 'cakes/order', status: 'in progress' }, problems: [] });
  expect(await asking.find({ filters: { type: ['order'] } })).toMatchObject({ count: 1, lines: [{ row }] });
  const events = await asking.find({ tab: `${row.id}/activity` });
  expect(eventsIn(events).map(({ says }) => says)).toContain('Order added');
});

test('it takes nothing that only assets have, and nobody sets its status', async () => {
  const { asking } = project;
  await expect(asking.add({ ...WEDDING, folder: 'art/wedding' })).rejects.toThrow('Only assets can have');
  await expect(asking.add({ ...WEDDING, assetType: 'cake' })).rejects.toThrow('Only assets can have');
  await expect(asking.set({ name: 'Wedding', properties: { tags: 'small' }, by: 'ann' })).rejects.toThrow(
    'of an order',
  );
  await expect(asking.move({ name: 'Wedding', status: 'done', by: 'ann' })).rejects.toThrow(
    'Wedding is an order; its status',
  );
});

test('its fork has files of its own, and a task can mention both', async () => {
  const { asking, root } = project;
  const folder = await bake('Wedding');
  const fork = { name: 'Wedding', stage: 'pack', by: 'ann' };
  await expect(asking.fork(fork)).rejects.toThrow('name');
  await asking.fork({ ...fork, called: 'Birthday' });
  put(root, `${folder}/list.txt`, 'One tier');
  await project.here.look('bakery');
  expect(await stepsOf('Birthday')).toEqual(['bake: done', 'pack: to do']);
  expect(await stepsOf('Wedding')).not.toEqual(await stepsOf('Birthday'));
  const task = { type: 'task', name: 'Call them', properties: { 'requested-by': 'Ann' }, by: 'ann' };
  const { row } = await asking.add({ ...task, mentions: ['Wedding', 'Birthday'] });
  expect((await asking.find({ tab: `${row.id}/mentions` })).count).toBe(2);
});

test('without its extension it stays in sight as what it is, and nobody changes it', async () => {
  const { asking } = project;
  here = [];
  await project.here.look('bakery');
  expect((await asking.show({ name: 'Wedding' })).row).toMatchObject({ type: 'cakes/order', status: 'invalid' });
  await expect(asking.comment({ name: 'Wedding', text: 'Hi.', by: 'ann' })).rejects.toThrow('Extension cakes');
});

test.each([
  [{ ...ORDER, name: 'Task' }, 'Type order: Task is already used by Glopper'],
  [{ ...ORDER, many: undefined }, 'types.1.many: missing; add the plural name'],
  [{ ...ORDER, of: 'task' }, 'types.1.of: must be asset, or remove it'],
])('a type that cannot be one says why: %j', (type, why) => {
  const said = JSON.stringify({ ...EXTENSION, types: [...EXTENSION.types, type] });
  const { why: unread = '', problems } = extensionIn('cakes', '/made-up/cakes', said);
  expect([unread, ...problems].join('\n')).toContain(why);
});

test('one in an older format is named with its version, so a newer one can be found', () => {
  const said = JSON.stringify({ ...EXTENSION, format: 3, asset_types: [] });
  expect(extensionIn('cakes', '/made-up/cakes', said)).toMatchObject({
    why: 'Extension Cakes uses an older format.',
    version: EXTENSION.version,
  });
});
