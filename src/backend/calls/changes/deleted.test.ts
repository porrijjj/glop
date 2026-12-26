import { afterAll, expect, test } from 'vitest';
import { bakery } from '#backend/calls/sample.ts';
import type { Change } from '#backend/files/change.ts';
import * as formats from '#backend/files/formats.ts';
import { newId } from '#backend/files/ids.ts';
import * as places from '#backend/files/places.ts';
import { addUser, fill } from '#backend/files/sample.ts';

const { root, here, asking, end } = bakery();
afterAll(end);

const LANTERN = 'Lantern lantern-0';
const EGGS = 'Buy eggs lantern-0';
/** Does something without a command, since none deletes anything yet. */
const byHand = async (work: (all: Change) => void) => {
  fill(root, work);
  await here.look('bakery');
};

test('a deleted user is still named by their name, and nobody can choose them', async () => {
  const bo = newId();
  await byHand((all) => {
    addUser(all, 'Bo', bo);
  });
  await asking.assign({ name: EGGS, user: 'Bo', by: 'Bo' });
  await byHand((all) => {
    all.edit(formats.user, places.newUser('Bo', bo), (now) => ({ ...now, deleted: true }));
  });
  const { names, problems } = await asking.show({ name: EGGS });
  expect([names[bo]?.name, problems]).toEqual(['Bo', []]);
  expect((await asking.show({ name: bo })).row.name).toBe('Bo');
  expect((await asking.project()).users.map(({ name }) => name)).toEqual(['Ann']);
  await expect(asking.assign({ name: LANTERN, stage: 'pack', user: bo })).rejects.toThrow('No user on the team');
});

test('a task in a deleted epic says which one that was, and nothing else gets its ID', async () => {
  const party = { type: 'epic', name: 'Party', requestedBy: 'Theo', id: newId() };
  const { row, path = '' } = await asking.show({ name: (await asking.add(party)).row.id });
  await asking.set({ name: EGGS, epics: [row.id] });
  await byHand((all) => {
    all.happened('tasks', path, { what: 'deleted' });
  });
  expect((await asking.show({ name: EGGS })).problems).toEqual([
    `${EGGS} references deleted epic Party. Choose another or remove it.`,
  ]);
  await expect(asking.add(party)).rejects.toThrow(`belonged to deleted record Party`);
  await expect(asking.show({ name: 'Party' })).rejects.toThrow('No record matching');
});

test('another asset can have the folder of a deleted one', async () => {
  const cake = { type: 'asset', name: 'Tart', assetType: 'cake', folder: 'art/lantern-0' };
  await expect(asking.add(cake)).rejects.toThrow('is already used by another asset');
  const { path = '' } = await asking.show({ name: LANTERN });
  await byHand((all) => {
    all.happened('assets', path, { what: 'deleted' });
  });
  const { row } = await asking.add(cake);
  await asking.handIn({ name: row.id, stage: 'bake', files: ['base.txt'], by: 'ann' });
  expect((await asking.show({ name: row.id })).problems).toEqual([]);
});
