import { afterAll, expect, test } from 'vitest';
import { bakery } from '#backend/calls/sample.ts';

const { asking, end } = bakery();
afterAll(end);

const by = { by: 'ann' };
const added = async (type: 'epic' | 'task', name: string, own: { epic?: string } = {}) =>
  (await asking.add({ type, name, properties: { 'requested-by': 'Theo', ...own } })).row.id;
const moved = async (name: string, status: string) => (await asking.move({ name, status, ...by })).mismatches;

test('a change says which epic its work no longer fits, and only that change', async () => {
  const party = await added('epic', 'Party');
  const other = await added('epic', 'Picnic');
  const [bread, jam] = [
    await added('task', 'Bake bread', { epic: party }),
    await added('task', 'Boil jam', { epic: party }),
  ];
  const says = (status: string, work: string) => [{ id: party, type: 'tasks/epic', name: 'Party', status, work }];
  expect(await moved(bread, 'doing')).toEqual(says('to-do', 'in-progress'));
  expect((await asking.set({ name: bread, description: 'With seeds' })).mismatches).toBeUndefined();
  expect(await moved(party, 'doing')).toBeUndefined();
  expect(await moved(jam, 'done')).toBeUndefined();
  expect(await moved(party, 'done')).toEqual(says('done', 'in-progress'));
  expect(await moved(bread, 'done')).toBeUndefined();
  const properties = { 'requested-by': 'Theo', epic: party };
  const last = await asking.add({ type: 'task', name: 'Set the table', properties });
  expect(last.mismatches).toEqual(says('done', 'in-progress'));
  // It takes the open work out of one, and the other hasn't started either
  expect((await asking.set({ name: last.row.id, properties: { epic: other } })).mismatches).toBeUndefined();
  expect(await moved(party, 'to-do')).toEqual(says('to-do', 'done'));
});

test('an asset counts as work of its epic', async () => {
  const cakes = await added('epic', 'Cakes');
  const lantern = 'Lantern lantern-0';
  await asking.set({ name: lantern, properties: { epic: cakes } });
  const { mismatches } = await asking.move({ name: lantern, status: 'canceled', note: 'Too dark', ...by });
  expect(mismatches).toMatchObject([{ id: cakes, work: 'done' }]);
});
