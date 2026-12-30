/** What happens to properties that the project and its extensions add to records. */
import { afterAll, beforeAll, expect, test } from 'vitest';
import { INSTALLED } from '#backend/cache/sample-extension.ts';
import { bakery, eventsIn } from '#backend/calls/sample.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import { extensionIn } from '#backend/files/extension.ts';
import * as formats from '#backend/files/formats.ts';
import { lookAtOnce } from '#backend/storage/disk/at-once.ts';
import { fill, put, putProject } from '#backend/files/sample.ts';
import { VERSION } from '#backend/files/version.ts';

const EGGS = 'Buy eggs lantern-0';
const LANTERN = 'Lantern lantern-0';
const flags = extensionIn(
  'flags',
  '/made-up/flags',
  JSON.stringify({
    format: 5,
    id: 'flags',
    name: 'Flags',
    version: '1.0.0',
    about: 'Shows flags.',
    needs: [{ id: 'glopper', version: VERSION }],
    properties: [
      {
        id: 'colors',
        name: 'Colors',
        types: { task: 'saved', asset: 'saved' },
        kind: 'flags/stripes',
        after: 'priority',
      },
      { id: 'winds', name: 'Winds', types: { asset: 'saved' }, kind: 'number' },
    ],
    property_kinds: [{ id: 'stripes', as: 'text', page: 'page/stripes.js' }],
  }),
);
/** An installed extension is there from the next question on. */
let extensions = [...INSTALLED().extensions, flags];
const { root, here, asking, end } = bakery(() => ({ ...INSTALLED(), ...broughtBy(extensions, []), extensions }));
const project = (...ids: readonly string[]) => {
  putProject(root, { extensions: ids.map((id) => ({ id, version: '0.0.0' })) });
};
beforeAll(() => {
  const properties = [
    { id: 'priority', name: 'Priority', types: { task: 'saved' }, kind: 'number' },
    { id: 'paint', name: 'Paint', types: { asset: 'saved' }, kind: 'flags/stripes' },
    { id: 'glaze', name: 'Glaze', types: { asset: 'saved' }, kind: 'text', activity: true },
    { id: 'talk', name: 'Talk', types: { task: { count: { in: 'comments' } } }, kind: 'number' },
  ];
  put(root, 'glopper/properties.json', JSON.stringify({ format: 2, properties }));
  project('cakes', 'flags');
});
afterAll(end);

const textOfTask = (id: string) =>
  [...lookAtOnce(root).files.keys()].find((place) => place.endsWith(`-${id}/work.json`)) ?? '';
const valuesOf = async (name: string) => (await asking.show({ name })).row.properties;
const values = { 'flags/colors': 'red gold', paint: 'white' };

test('a property that is added to an asset or a task takes only what fits, on the records that it is for', async () => {
  await asking.set({ name: EGGS, properties: { Colors: 'blue', priority: 2 } });
  await asking.set({ name: LANTERN, properties: { ...values, tags: null, 'flags/winds': 3 } });
  expect(await valuesOf(EGGS)).toMatchObject({ 'flags/colors': 'blue', priority: 2 });
  expect(await valuesOf(LANTERN)).toMatchObject({ ...values, 'flags/winds': 3 });
  const ids = (await asking.project()).properties.map(({ id }) => String(id));
  expect(ids.slice(ids.indexOf('priority')).slice(0, 2)).toEqual(['priority', 'flags/colors']);

  const wrong = (name: string, properties: object) => asking.set({ name, properties });
  await expect(wrong(LANTERN, { 'flags/winds': 'many' })).rejects.toThrow('Winds requires a number');
  await expect(wrong(EGGS, { winds: 3 })).rejects.toThrow(
    'winds is not a property of a task. Use Epic, Blocked by, Requested by, Branch, Pull request, Assignee, Priority, Colors',
  );
  await expect(wrong(LANTERN, { branch: 'new glaze' })).rejects.toThrow('use a valid Git branch name');
  await expect(wrong(LANTERN, { 'pull-request': 'https://example.org/pull/3' })).rejects.toThrow('requires a branch');
  await expect(wrong(LANTERN, { priority: 3 })).rejects.toThrow(
    'priority is not a property of an asset. Use Epic, Blocked by, Tags',
  );
});

test('each new value of a property whose changes are in Activity is there, and only the last one counts', async () => {
  for (const glaze of ['white', 'white', 'gold', null])
    await asking.set({ name: LANTERN, properties: { glaze }, by: 'Ann' });
  await asking.set({ name: LANTERN, properties: { glaze: 'gold' } });
  const { id } = (await asking.show({ name: LANTERN })).row;
  const log = await asking.find({ tab: `${id}/activity`, view: 'timeline' });
  const own = eventsIn(log)
    .filter(({ says }) => says.startsWith('Glaze'))
    .map(({ says, set }) => [says, set?.value]);
  expect(own).toEqual([
    ['Glaze:', 'gold'],
    ['Glaze removed', undefined],
    ['Glaze:', 'gold'],
    ['Glaze:', 'white'],
  ]);
  expect(await valuesOf(LANTERN)).toMatchObject({ ...values, glaze: 'gold' });
});

test('without its extension a value stays as it is, nobody can change it, and the rest of the record goes on', async () => {
  extensions = [...INSTALLED().extensions];
  await here.look('bakery');
  const why = 'Extension flags isn’t installed';
  const { notices, properties } = await asking.project();
  expect(notices.filter((one) => one.includes('flags'))).toEqual([expect.stringContaining(why)]);
  expect(properties.map(({ id }) => id)).not.toContain('flags/colors');
  await expect(asking.set({ name: EGGS, properties: { 'flags/colors': 'red' } })).rejects.toThrow(why);
  await expect(asking.set({ name: LANTERN, properties: { paint: 'red' } })).rejects.toThrow(why);

  await asking.set({ name: EGGS, properties: { priority: 1 }, description: 'Ten.' });
  await asking.set({ name: LANTERN, description: 'It glows.' });
  expect(await valuesOf(LANTERN)).toMatchObject({ paint: 'white' });
  extensions.push(flags);
  await here.look('bakery');
  expect(await valuesOf(EGGS)).toMatchObject({ 'flags/colors': 'blue', priority: 1 });
  expect(await valuesOf(LANTERN)).toMatchObject(values);
});

test('a value is named when the project does not need its extension, or when that has no such property', async () => {
  const problems = async () => (await asking.show({ name: EGGS })).problems.join('\n');
  project('cakes');
  await here.look('bakery');
  expect(await problems()).toContain('Extension flags isn’t added to this project yet. Open Settings');
  await asking.set({ name: EGGS, description: 'Six.' });

  project('cakes', 'flags');
  extensions = [...INSTALLED().extensions, { ...flags, properties: [] }];
  await here.look('bakery');
  expect(await problems()).toContain('Extension flags has no property with ID colors');
});

test('a value that a record cannot have stays until somebody removes it, and stops nothing else', async () => {
  extensions = [...INSTALLED().extensions, flags];
  const { id } = (await asking.show({ name: EGGS })).row;
  const wrong = { mood: 'good', 'flags/winds': 3, priority: 'high' };
  fill(root, (all) =>
    all.edit(formats.task, textOfTask(id), (task) => ({ ...task, properties: { ...task.properties, ...wrong } })),
  );
  await here.look('bakery');
  const problems = async () => (await asking.show({ name: EGGS })).problems;
  const all = [
    'Priority: "high" is not a valid number value',
    'Property Winds does not apply to tasks. Remove it',
    'properties.json has no property with ID mood',
  ];
  expect((await problems()).toSorted()).toEqual(all);
  expect(await valuesOf(EGGS)).not.toHaveProperty('priority');

  await asking.set({ name: EGGS, description: 'Twelve.', properties: { 'flags/colors': 'white' } });
  await asking.move({ name: EGGS, status: 'Done' });
  expect((await problems()).toSorted()).toEqual(all);
  await asking.set({ name: EGGS, properties: { mood: null, winds: null, priority: 3 } });
  expect(await problems()).toEqual([]);
  expect(await valuesOf(EGGS)).toMatchObject({ 'flags/colors': 'white', priority: 3 });
});

test('nobody can write a calculated value, and one in a file counts for nothing', async () => {
  await asking.comment({ name: EGGS, text: 'How many?', by: 'Ann' });
  await expect(asking.set({ name: EGGS, properties: { talk: 7 } })).rejects.toThrow(
    'Talk is calculated and cannot be set',
  );
  const { id } = (await asking.show({ name: EGGS })).row;
  fill(root, (all) =>
    all.edit(formats.task, textOfTask(id), (task) => ({ ...task, properties: { ...task.properties, talk: 7 } })),
  );
  await here.look('bakery');
  const { problems, row } = await asking.show({ name: EGGS });
  expect(problems).toEqual([expect.stringContaining('Talk is calculated and cannot be set in a file. Remove it')]);
  expect(row.properties).toMatchObject({ talk: 1 });
  await asking.set({ name: EGGS, properties: { talk: null } });
  expect((await asking.show({ name: EGGS })).problems).toEqual([]);
});
