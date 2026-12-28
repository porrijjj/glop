import { afterEach, beforeEach, expect, onTestFinished, test } from 'vitest';
import { INSTALLED, installed } from '#backend/cache/sample-extension.ts';
import { bakery } from '#backend/calls/sample.ts';
import * as formats from '#backend/files/formats.ts';
import * as places from '#backend/files/places.ts';
import { ANN, fill } from '#backend/files/sample.ts';

const LANTERN = 'Lantern lantern-0';
const EGGS = 'Buy eggs lantern-0';

let its: ReturnType<typeof bakery> & { readonly bo: string };
beforeEach(async () => {
  const all = bakery();
  const { row } = await all.asking.add({ type: 'user', name: 'Bo', userType: 'agent' });
  its = { ...all, bo: row.id };
});
afterEach(() => {
  its.end();
});

const propertiesOf = async (name: string): Promise<object> => (await its.asking.show({ name })).row.properties;
const onTeam = async () => (await its.asking.project()).users.map(({ name }) => name);

test('an archived user loses only what is left to do, and all they did keeps their name', async () => {
  const { asking, bo } = its;
  await asking.assign({ name: EGGS, user: 'Bo', by: 'Ann' });
  await asking.assign({ name: LANTERN, stage: 'pack', user: 'Bo', by: 'Ann' });
  const sweep = { type: 'task', name: 'Sweep', properties: { 'requested-by': 'Bo', assignee: 'Bo' }, status: 'Done' };
  await asking.add({ ...sweep, by: 'Bo' });
  const { row, work } = await asking.archiveUser({ name: 'bo', by: 'Ann' });
  expect(row).toMatchObject({ id: bo, status: 'archived' });
  expect(work.map(({ name }) => name).toSorted()).toEqual([EGGS, LANTERN]);
  for (const name of [EGGS, LANTERN]) expect(JSON.stringify(await propertiesOf(name))).not.toContain(bo);
  expect(await propertiesOf('Sweep')).toMatchObject({ assignee: [bo], 'requested-by': [bo] });
  expect((await asking.show({ name: 'Sweep' })).names).toMatchObject({ [bo]: { name: 'Bo' } });
});

test('an archived user also loses steps of an asset whose extension is missing', async () => {
  let extensions = [installed()];
  const { asking, here, end } = bakery(() => ({ ...INSTALLED(), extensions }));
  onTestFinished(end);
  const { row } = await asking.add({ type: 'user', name: 'Bo', userType: 'agent' });
  await asking.assign({ name: LANTERN, stage: 'pack', user: 'Bo', by: 'Ann' });
  extensions = [];
  await here.look('bakery');
  const { work } = await asking.archiveUser({ name: 'Bo', by: 'Ann' });
  expect(work).toMatchObject([{ name: LANTERN, status: 'invalid' }]);
  extensions = [installed()];
  await here.look('bakery');
  const { workflow } = await asking.show({ name: LANTERN });
  expect(workflow?.steps.length).toBeGreaterThan(0);
  expect(JSON.stringify(workflow?.steps)).not.toContain(row.id);
});

test('work that another branch gave to an archived user is noticed until they are archived again', async () => {
  const { asking, root, here, bo } = its;
  await asking.assign({ name: EGGS, user: 'Bo', by: 'Ann' });
  // As it is once Git has merged a branch where somebody archived them
  fill(root, (all) => {
    all.edit(formats.user, places.newUser('Bo', bo), (now) => ({ ...now, archived: true }));
  });
  await here.look('bakery');
  const notices = async () => (await asking.project()).notices.filter((one) => one.includes(bo));
  expect(await notices()).toHaveLength(1);
  const { work } = await asking.archiveUser({ name: 'Bo', by: 'Ann' });
  expect(work.map(({ name }) => name)).toEqual([EGGS]);
  expect(await notices()).toEqual([]);
});

test('nothing new can name an archived user until somebody restores them', async () => {
  const { asking, bo } = its;
  await asking.archiveUser({ name: 'Bo' });
  expect(await onTeam()).toEqual(['Ann']);
  const all = [
    () => asking.assign({ name: EGGS, user: 'Bo' }),
    () => asking.assign({ name: LANTERN, stage: 'pack', user: bo }),
    () => asking.comment({ name: EGGS, text: 'Six', by: 'bo' }),
    () => asking.comment({ name: EGGS, text: 'Six?', options: ['Yes', 'No'], for: ['Bo'], by: 'Ann' }),
    () => asking.add({ type: 'user', name: 'Bo', userType: 'agent' }),
    () => asking.add({ type: 'user', name: 'Bo', userType: 'agent', id: bo }),
  ];
  for (const one of all) await expect(one()).rejects.toThrow(`Bo is archived. Run glopper restore-user ${bo} first`);
  await asking.restoreUser({ name: 'Bo' });
  await asking.assign({ name: EGGS, user: 'Bo' });
  expect([await onTeam(), await propertiesOf(EGGS)]).toMatchObject([['Ann', 'Bo'], { assignee: [bo] }]);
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
  const { row } = await asking.add({ type: 'user', name: 'Cleo', userType: 'agent' });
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
