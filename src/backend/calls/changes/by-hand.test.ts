/** Work of a type that an extension brings without stages, which works like a task. */
import { afterEach, beforeEach, expect, test } from 'vitest';
import { EXTENSION, INSTALLED, installed } from '#backend/cache/sample-extension.ts';
import { bakery } from '#backend/calls/sample.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import { extensionIn } from '#backend/files/extension.ts';

const COMPLAINT = {
  id: 'complaint',
  name: 'Complaint',
  many: 'Complaints',
  icon: 'text',
  about: 'What a customer did not like.',
};
const approval = { by: ['person'], open_results: 'allowed' };
const having = (type: object) => [installed({ types: [...EXTENSION.types, type] })];
const WITH_STAGES = having({ ...COMPLAINT, stages: ['bake'], approval });
const ASKED = { properties: { 'requested-by': 'Ann' }, by: 'ann' };
const SOUR = { ...ASKED, type: 'complaint', name: 'Sour cream' };
const { name } = SOUR;

let project: ReturnType<typeof bakery>;
let here = having(COMPLAINT);
beforeEach(async () => {
  here = having(COMPLAINT);
  const { types } = INSTALLED();
  project = bakery(() => ({ ...broughtBy(here, []), extensions: here, types }));
  await project.asking.add(SOUR);
});
afterEach(() => {
  project.end();
});

/** What is installed changes. */
async function getting(installs: typeof here) {
  here = installs;
  await project.here.look('bakery');
}
const rowOf = async (called: string) => (await project.asking.show({ name: called })).row;

test('it is assigned, moved and commented on like a task, also without its extension', async () => {
  const { asking } = project;
  await asking.add({ ...ASKED, type: 'epic', name: 'Better cream' });
  await asking.set({ name, properties: { epic: 'Better cream', branch: 'fresh-cream' }, by: 'ann' });
  await asking.add({ type: 'user', name: 'Ben', userType: 'person' });
  await asking.assign({ name, user: 'Ben', by: 'ann' });
  const ben = (await rowOf('Ben')).id;
  expect(await rowOf(name)).toMatchObject({
    status: 'to-do',
    properties: { assignee: [ben], branch: ['fresh-cream'] },
  });
  expect((await rowOf('Better cream')).properties).toMatchObject({ 'open-work': 1 });
  await getting([]);
  await asking.comment({ name, text: 'It was the milk.', by: 'ann' });
  await asking.move({ name, status: 'done', by: 'ann' });
  const { row, problems } = await asking.show({ name });
  expect({ row, problems }).toMatchObject({ row: { type: 'cakes/complaint', status: 'done' }, problems: [] });
  expect(row.properties).not.toHaveProperty('assignee');
  expect((await rowOf('Better cream')).properties).toMatchObject({ progress: 1 });
  await getting(having(COMPLAINT));
  expect(await asking.find({ filters: { type: ['complaint'] } })).toMatchObject({ count: 1 });
});

test('it has none of what only stages or other types have', async () => {
  const { asking } = project;
  await asking.add({ ...ASKED, type: 'task', name: 'Call them' });
  for (const called of [name, 'Call them'])
    await expect(asking.attach({ name: called, stage: 'bake', files: [], by: 'ann' })).rejects.toThrow(
      `${called} has no stages`,
    );
  await expect(asking.move({ name, stage: 'bake', status: 'done', by: 'ann' })).rejects.toThrow('has no stages');
  await expect(asking.add({ ...SOUR, name: 'Dry', folder: 'art/dry' })).rejects.toThrow(
    'cannot have an asset type or folder',
  );
});

test('its own file says whether it has steps, whatever its extension says since', async () => {
  const { asking } = project;
  await getting(WITH_STAGES);
  await asking.add({ ...SOUR, name: 'Dry crust' });
  await asking.move({ name, status: 'done', by: 'ann' });
  expect(await rowOf(name)).toMatchObject({ status: 'done' });
  const before = await asking.show({ name: 'Dry crust' });
  expect(before.workflow?.steps).toHaveLength(1);
  await getting(having(COMPLAINT));
  const { row, problems } = await asking.show({ name: 'Dry crust' });
  expect(row).toMatchObject({ name: 'Dry crust', status: 'invalid' });
  expect(problems).toEqual([expect.stringContaining('Complaint has no stages')]);
  await getting(WITH_STAGES);
  expect((await asking.show({ name: 'Dry crust' })).workflow).toEqual(before.workflow);
});

test.each([
  [{ types: [{ ...COMPLAINT, approval }] }, 'types.0.approval: only for a type with stages'],
  [{ types: [{ ...COMPLAINT, optional: ['bake'] }] }, 'types.0.optional: only for a type with stages'],
  [{ types: [{ ...COMPLAINT, stages: ['bake'] }] }, 'types.0.approval: missing'],
  [{ types: [COMPLAINT] }, 'Cakes has no types with stages'],
  [
    {
      types: [...EXTENSION.types, COMPLAINT],
      tools: EXTENSION.tools.map((tool) => ({ ...tool, types: ['cake', 'complaint'] })),
    },
    'Mixer: type complaint has no stages',
  ],
])('an extension that gives it something for stages says why it cannot: %j', (said, why) => {
  const { why: unread = '', problems } = extensionIn(
    EXTENSION.id,
    '/made-up/cakes',
    JSON.stringify({ ...EXTENSION, choices: [], ...said }),
  );
  expect([unread, ...problems].join('\n')).toContain(why);
});
