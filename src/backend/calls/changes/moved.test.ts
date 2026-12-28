/** A stage that nobody approves, so somebody moves it by hand. */
import { afterAll, expect, test } from 'vitest';
import { EXTENSION, INSTALLED, installed } from '#backend/cache/sample-extension.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import { bakery, eventsIn } from '#backend/calls/sample.ts';
import { put } from '#backend/files/sample.ts';

const [cake] = EXTENSION.types;
const WISH = {
  id: 'wish',
  name: 'Wish',
  goal: 'Ask them.',
  done: 'They have said it.',
  holds: 'several',
  approval: null,
};
const stages = ['wish', 'bake', 'pack'];
const more = {
  stages: [WISH, ...EXTENSION.stages],
  types: [cake, { ...cake, of: undefined, id: 'order', name: 'Order', many: 'Orders', icon: 'text', stages }],
};
const { root, asking, end } = bakery(() => {
  const all = [installed(more)];
  return { ...broughtBy(all, []), extensions: all, types: INSTALLED().types };
});
afterAll(end);

const on = (name: string, stage = 'wish') => ({ name, stage, by: 'ann' });
const stepsOf = async (name: string) => {
  const { row, workflow } = await asking.show({ name });
  const steps = workflow?.steps.map(({ id, workflowProgress }) => `${id}: ${String(workflowProgress)}`);
  return [String(row.status), ...(steps ?? [])];
};
const add = (name: string) => asking.add({ type: 'order', name, properties: { 'requested-by': 'Ann' }, by: 'ann' });

test('it is where somebody moved it, with or without files, and the next one waits for that', async () => {
  await add('Wedding');
  expect(await stepsOf('Wedding')).toEqual(['to-do', 'wish: to do', 'bake: waiting']);
  const { path } = await asking.show({ name: 'Wedding' });
  put(root, `${path}/made/wish.txt`, 'Three tiers');
  await asking.handIn({ ...on('Wedding'), files: [`${path}/made/wish.txt`] });
  expect(await stepsOf('Wedding')).toEqual(['in progress', 'wish: in progress', 'bake: waiting']);
  await asking.move({ ...on('Wedding'), status: 'Done' });
  expect(await stepsOf('Wedding')).toEqual(['in progress', 'wish: done', 'bake: to do']);
  await asking.move({ ...on('Wedding'), status: 'to do' });
  expect(await stepsOf('Wedding')).toEqual(['in progress', 'wish: to do', 'bake: waiting']);
  const { row } = await asking.show({ name: 'Wedding' });
  const says = eventsIn(await asking.find({ tab: `${row.id}/activity` })).map((one) => one.says);
  expect(says.slice(0, 3)).toEqual(['Wish: to do', 'Wish: done', 'Wish: in progress']);
});

test('a fork has it as it was, also without files', async () => {
  await add('Picnic');
  await asking.move({ ...on('Picnic'), status: 'done' });
  await asking.fork({ ...on('Picnic', 'bake'), called: 'Party' });
  expect(await stepsOf('Party')).toEqual(['in progress', 'wish: done', 'bake: to do']);
  const { row, problems } = await asking.show({ name: 'Party' });
  expect({ problems, ...(await asking.find({ tab: `${row.id}/activity` })) }).toMatchObject({ problems: [], count: 1 });
});

test('nobody reviews it, and nobody moves one that needs an approval', async () => {
  await add('Birthday');
  const { path } = await asking.show({ name: 'Birthday' });
  put(root, `${path}/made/wish.txt`, 'Blue');
  const { workflow } = await asking.handIn({ ...on('Birthday'), files: [`${path}/made/wish.txt`] });
  const review = { revision: workflow?.steps[0]?.revision, verdict: 'approved', finding: 'Good', userType: 'person' };
  await expect(asking.review({ ...on('Birthday'), ...review, by: 'Theo' })).rejects.toThrow('does not need approval');
  await expect(asking.move({ ...on('Birthday', 'bake'), status: 'done' })).rejects.toThrow('requires approval');
  await expect(asking.move({ name: 'Birthday', status: 'done' })).rejects.toThrow('To move Wish, add --stage wish');
  const { problems } = installed({ ...more, validations: [{ ...EXTENSION.validations[0], stages: ['wish', 'bake'] }] });
  expect(problems.join('\n')).toContain('stage wish has no approval');
});
