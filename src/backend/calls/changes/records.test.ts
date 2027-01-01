import { afterAll, beforeAll, expect, test } from 'vitest';
import { newId } from '#backend/files/ids.ts';
import { ANN, lookAtOnce, put } from '#backend/files/sample.ts';
import { bakery, eventsIn } from '#backend/calls/sample.ts';

const { root, asking, end } = bakery();
const choices = [
  { id: 'high', name: 'High' },
  { id: 'low', name: 'Low' },
];
beforeAll(() => {
  const properties = [
    {
      id: 'priority',
      name: 'Priority',
      types: { 'tasks/epic': 'saved', 'tasks/task': 'saved' },
      kind: 'choice',
      choices,
    },
    { id: 'eggs', name: 'Eggs', types: { 'tasks/task': 'saved' }, kind: 'number' },
  ];
  put(root, 'glopper/properties.json', JSON.stringify({ format: 3, properties }));
  put(root, 'notes/oven.txt', 'Hot');
});
afterAll(end);

const LANTERN = 'Lantern lantern-0';
const EGGS = 'Buy eggs lantern-0';
const MILK = 'Buy milk lantern-0';
const by = { by: 'ann' };
const saved = () => [...lookAtOnce(root).files.keys()];
const labels = async (name: string) => {
  const { row, workflow, sections, names } = await asking.show({ name });
  return JSON.stringify([row.properties, workflow?.canceled, sections, names]);
};

test('an epic is added with its assets, and a task in it with all it says', async () => {
  const epic = await asking.add({
    type: 'epic',
    name: 'Party',
    properties: { 'requested-by': 'Theo' },
    work: [LANTERN],
    ...by,
  });
  const task = await asking.add({
    type: 'task',
    name: 'Bake',
    description: 'All of them.',
    properties: {
      'relates-to': [LANTERN],
      priority: 'HIGH',
      Eggs: '6',
      assignee: 'Ann',
      epic: 'party',
      'requested-by': 'ann',
    },
    status: 'doing',
    ...by,
  });
  expect(epic.row.name).toBe('Party');
  const shown = await labels(task.row.id);
  for (const one of ['Party', '["high"]', '"eggs":6', 'Ann', '"relates-to"']) expect(shown).toContain(one);
  expect(await labels(LANTERN)).toContain(epic.row.id);
});

test('work says what blocks it, which both sides show, and it can be started anyway', async () => {
  await asking.set({ name: EGGS, properties: { 'blocked-by': [MILK, LANTERN] }, ...by });
  const { row } = await asking.move({ name: EGGS, status: 'doing', ...by });
  expect(row.status).toBe('doing');
  const listed = async (name: string, section: string) =>
    (await asking.show({ name })).sections.find(({ id }) => id === section)?.count;
  expect(await listed(EGGS, 'blocked-by')).toBe(2);
  expect(await listed(MILK, 'blocks')).toBe(1);
  expect(await listed(LANTERN, 'blocks')).toBe(1);
});

/** What the section Relates to of a record lists. */
const relatedTo = async (record: string) =>
  JSON.stringify(
    (await asking.find({ tab: `${record}/relates-to` })).lines.map((line) => 'row' in line && line.row.name),
  );
const relate = (name: string, others: string[] | null) =>
  asking.set({ name, properties: { 'relates-to': others }, ...by });

test('one of two related records says so, both show it, and either can take it back', async () => {
  const others = [MILK, 'Ann', 'Bake cakes'];
  await relate(EGGS, others);
  for (const other of others) {
    expect(await relatedTo(EGGS)).toContain(other);
    expect(await relatedTo(other)).toContain(EGGS);
  }
  await relate('Ann', [LANTERN]);
  await relate(MILK, null);
  expect(await relatedTo(EGGS)).toBe('["Bake cakes"]');
  expect(await relatedTo('Ann')).toBe(JSON.stringify([LANTERN]));
  await relate('Bake cakes', [MILK]); // it has no file here, so the others say it
  expect(await relatedTo('Bake cakes')).toBe(JSON.stringify([MILK]));
  expect(await relatedTo(EGGS)).toBe('[]');
  await relate('Bake cakes', null);
  expect(await relatedTo(MILK)).toBe('[]');
});

test('an asset is added with the stages of its type, in a folder that can be there already', async () => {
  put(root, 'art/tart/plan.txt', 'Round');
  const asset = {
    type: 'asset',
    name: 'Tart',
    properties: { 'requested-by': 'ann', 'asset-type': 'cake', tags: 'small' },
    ...by,
  };
  const { row } = await asking.add({ ...asset, folder: 'art/tart/' });
  const { workflow: own } = await asking.show({ name: row.id });
  expect(own?.steps.map(({ id }) => id)).toEqual(['bake']); // the other one is optional
  expect(await labels('Tart')).toContain('small');
  await expect(asking.add({ ...asset, folder: 'art/tart' })).rejects.toThrow(
    'art/tart is already used by another record',
  );
  for (const folder of ['art', 'art/tart/plans'])
    await expect(asking.add({ ...asset, folder })).rejects.toThrow('overlaps with the folder of another record');
});

const user = { type: 'user', name: 'New', userType: 'agent', properties: { guides: 'Bake cakes' } };

test('an agent joins the team, and can work on a task from then on', async () => {
  const joins = { ...user, name: 'Whisk', description: 'Beats eggs.', id: newId() };
  const { row } = await asking.add(joins);
  expect(await asking.add(joins)).toMatchObject({ row });
  expect((await asking.project()).users).toContainEqual(expect.objectContaining({ id: row.id, userType: 'agent' }));
  await asking.assign({ name: MILK, user: 'whisk' });
  expect(await labels(MILK)).toContain(row.id);
  await asking.assign({ name: MILK, user: null });
});

test('what is sent twice is added once, and nobody can use its ID for something else', async () => {
  const sent = { type: 'task', name: 'Wash up', properties: { 'requested-by': 'Theo' }, id: newId() };
  const first = await asking.add(sent);
  expect(await asking.add(sent)).toEqual(first);
  await expect(asking.add({ ...sent, name: 'Dry up' })).rejects.toThrow('already has the ID');
});

test('a record is changed where something is said, and keeps the rest', async () => {
  await asking.set({ name: MILK, properties: { Priority: 'low', eggs: 2, branch: 'milk' } });
  const { row } = await asking.set({ name: MILK, rename: 'Buy cream', properties: { Priority: null } });
  const shown = await labels(row.id);
  expect(row.name).toBe('Buy cream');
  expect(shown).toContain('milk');
  expect(shown).not.toContain('low');
  await asking.set({ name: LANTERN, properties: { tags: null } });
  expect(await labels(LANTERN)).not.toContain('small');
});

test('a task is moved and assigned, and nothing happens when it is there already', async () => {
  const [moved, assigned] = [
    { name: EGGS, status: 'doing', ...by },
    { name: EGGS, user: 'ann', ...by },
  ];
  await asking.move(moved);
  await asking.assign(assigned);
  const before = saved();
  await asking.move(moved);
  await asking.assign(assigned);
  expect(saved()).toEqual(before);
  expect(await labels(EGGS)).toContain(ANN);
  await asking.assign({ name: EGGS, user: null });
  expect(await labels(EGGS)).not.toContain('"assignee"');
  await asking.move({ ...moved, status: 'done' });
});

test('a new status can come with a note, which is never lost', async () => {
  const doing = { name: EGGS, status: 'doing', ...by };
  await asking.move({ ...doing, note: 'Six are left' });
  const { row } = await asking.show({ name: EGGS });
  const events = eventsIn(await asking.find({ tab: `${row.id}/activity` }));
  expect(events).toContainEqual(expect.objectContaining({ says: 'Moved to Doing', text: 'Six are left' }));
  const before = saved();
  await asking.move({ ...doing, note: 'Six are left' });
  expect(saved()).toEqual(before);
  await expect(asking.move({ ...doing, note: 'Five are left' })).rejects.toThrow('is already Doing');
});

test('an asset is only canceled with a reason, and can go on', async () => {
  const canceled = { name: LANTERN, status: 'Canceled', ...by };
  await expect(asking.move(canceled)).rejects.toThrow('Provide a reason');
  await expect(asking.move({ ...canceled, status: 'done' })).rejects.toThrow('as a whole can be moved right now');
  await asking.move({ ...canceled, note: 'Too dark' });
  expect(await labels(LANTERN)).toContain('Too dark');
  await asking.resume({ name: LANTERN, ...by });
  expect(await labels(LANTERN)).not.toContain('Too dark');
  await expect(asking.resume({ name: LANTERN })).rejects.toThrow('is not canceled');
});

const task = { type: 'task', name: 'New', properties: { 'requested-by': 'Theo' } };
const cake = {
  type: 'asset',
  name: 'New',
  properties: { 'requested-by': 'ann', 'asset-type': 'cake' },
  folder: 'art/new',
};
test.each([
  ['a task nobody asked for', { ...task, properties: {} }, 'Specify Requested by for New'],
  ['a task with a folder', { ...task, folder: 'art/new' }, 'A task cannot have a folder'],
  ['a status that is not there', { ...task, status: 'gone' }, 'Use To do, Doing, Done'],
  ['a value that is not there', { ...task, properties: { priority: 'odd' } }, 'Use High, Low'],
  ['a text for a number', { ...task, properties: { eggs: 'some' } }, 'Eggs requires a number'],
  [
    'a pull request without its branch',
    { ...task, properties: { ...task.properties, 'pull-request': 'https://a.example/1' } },
    'also requires a branch',
  ],
  ['an epic that is an asset', { ...task, properties: { epic: LANTERN } }, 'is not an epic'],
  ['an asset without a type', { ...cake, properties: { 'requested-by': 'ann' } }, 'Choose an asset type'],
  ['a type that is not there', { ...cake, properties: { 'requested-by': 'ann', 'asset-type': 'pie' } }, 'Use Cake'],
  ['an asset without a folder', { ...cake, folder: undefined }, 'Specify a folder'],
  ['the folder of the project', { ...cake, folder: './' }, 'not the project folder itself'],
  ['a folder of Glopper', { ...cake, folder: 'Glopper/new' }, 'is ignored by Glopper'],
  ['a file as folder', { ...cake, folder: 'notes/oven.txt/new' }, 'is a file, not a folder'],
  ['a tag that is not there', { ...cake, properties: { ...cake.properties, tags: 'big' } }, 'Use Small'],
  ['a user who could be anything', { ...user, userType: undefined }, 'Specify whether New is a person or an agent'],
  ['a user who is on the team already', { ...user, name: 'ann' }, 'Ann is already on the team in Bakery'],
  ['a user with a status', { ...user, status: 'done' }, 'Users only accept'],
  ['a task that is an agent', { ...task, userType: 'agent' }, 'Only users have a user type'],
])('%s is refused, and nothing is saved', async (_, wrong, why) => {
  const before = saved();
  await expect(asking.add(wrong)).rejects.toThrow(why);
  expect(saved()).toEqual(before);
});
