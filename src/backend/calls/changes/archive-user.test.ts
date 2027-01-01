import { afterEach, beforeEach, expect, test } from 'vitest';
import { bakery } from '#backend/calls/sample.ts';
import * as formats from '#backend/files/formats.ts';
import * as places from '#backend/files/places.ts';
import { ANN, fill } from '#backend/files/sample.ts';

const LANTERN = 'Lantern lantern-0';
const EGGS = 'Buy eggs lantern-0';

let its: ReturnType<typeof bakery> & { readonly bo: string };
beforeEach(async () => {
  const all = bakery();
  const { row } = await all.asking.add({
    type: 'user',
    name: 'Bo',
    userType: 'agent',
    properties: { guides: 'Bake cakes' },
  });
  its = { ...all, bo: row.id };
});
afterEach(() => {
  its.end();
});

const propertiesOf = async (name: string): Promise<object> => (await its.asking.show({ name })).row.properties;
const onTeam = async () => (await its.asking.project()).users.map(({ name }) => name);

test('open work of an archived user goes on to whoever added it, and comes back to them with the user', async () => {
  const { asking, bo } = its;
  const { row: ann } = await asking.show({ name: 'Ann' });
  const work = { type: 'task', properties: { 'requested-by': 'Bo', assignee: 'Bo' }, by: 'Ann' };
  await asking.add({ ...work, name: 'Dust' });
  await asking.add({ ...work, name: 'Sweep', status: 'Done' });
  await asking.assign({ name: LANTERN, stage: 'bake', part: 'top', user: 'Bo', by: 'Ann' });
  const archived = await asking.archiveUser({ name: 'bo', by: 'Ann' });
  expect(archived.row).toMatchObject({ id: bo, status: 'archived' });
  expect(archived.work.map(({ name }) => name).toSorted()).toEqual(['Dust', LANTERN]);
  expect(await propertiesOf('Dust')).toMatchObject({ assignee: [ann.id], 'requested-by': [bo] });
  expect(JSON.stringify(await propertiesOf(LANTERN))).not.toContain(bo);
  expect((await asking.show({ name: 'Sweep' })).names).toMatchObject({ [bo]: { name: 'Bo' } });

  await asking.restoreUser({ name: 'Bo' });
  expect(await propertiesOf('Dust')).toMatchObject({ assignee: [bo] });
  expect(JSON.stringify(await propertiesOf(LANTERN))).toContain(bo);
});

test('nothing new can name an archived user until somebody restores them', async () => {
  const { asking, bo } = its;
  await asking.archiveUser({ name: 'Bo' });
  expect(await onTeam()).toEqual(['Ann', 'Theo']);
  const all = [
    () => asking.assign({ name: EGGS, user: 'Bo' }),
    () => asking.assign({ name: LANTERN, stage: 'pack', user: bo }),
    () => asking.comment({ name: EGGS, text: 'Six', by: 'bo' }),
    () => asking.comment({ name: EGGS, text: 'Six?', options: ['Yes', 'No'], for: ['Bo'], by: 'Ann' }),
    () => asking.add({ type: 'user', name: 'Bo', userType: 'agent', properties: { guides: 'Bake cakes' } }),
    () => asking.add({ type: 'user', name: 'Bo', userType: 'agent', id: bo }),
  ];
  for (const one of all) await expect(one()).rejects.toThrow(`Bo is archived. Run glopper restore-user ${bo} first`);
  await asking.restoreUser({ name: 'Bo' });
  await asking.assign({ name: EGGS, user: 'Bo' });
  expect([await onTeam(), await propertiesOf(EGGS)]).toMatchObject([['Ann', 'Bo', 'Theo'], { assignee: [bo] }]);
});

test('a question waits for nobody who is archived', async () => {
  const { asking } = its;
  const asks = { name: EGGS, text: 'Six?', options: ['Yes', 'No'], by: 'Ann' };
  const { comment: both } = await asking.comment({ ...asks, for: ['Ann', 'Bo'] });
  const { comment: one } = await asking.comment({ ...asks, for: ['Bo'] });
  await asking.answer({ name: EGGS, comment: both.id, option: 'Yes', by: 'Ann' });
  await asking.archiveUser({ name: 'Bo' });
  const stands = async ({ id }: { id: string }) =>
    (await asking.reply({ name: EGGS, comment: id, text: 'So', by: 'Ann' })).comment.question?.stands;
  expect([await stands(both), await stands(one)]).toEqual(['answered', 'closed']);
});

test('whoever an archived user managed goes to their manager', async () => {
  const { asking, root, here, bo } = its;
  const { row } = await asking.add({
    type: 'user',
    name: 'Cleo',
    userType: 'agent',
    properties: { guides: 'Bake cakes' },
  });
  fill(root, (all) => {
    all.edit(formats.user, places.newUser('Bo', bo), (now) => ({ ...now, properties: { manager: ANN } }));
    all.edit(formats.user, places.newUser('Cleo', row.id), (now) => ({ ...now, properties: { manager: bo } }));
  });
  await here.look('bakery');
  const { reports } = await asking.archiveUser({ name: 'Bo' });
  expect(reports).toMatchObject([{ id: row.id, properties: { manager: [ANN] } }]);
});

test('whoever uses this computer is not archived, since their next change would bring them back', async () => {
  const { asking } = its;
  await asking.you({ as: 'ann' });
  await expect(asking.archiveUser({ name: 'Ann' })).rejects.toThrow('You are Ann on this computer');
});
