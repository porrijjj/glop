/** How things that have the same name, or a name like the ID of another, are told apart. */
import { afterEach, expect, test } from 'vitest';
import { EXTENSION, INSTALLED, installed } from '#backend/cache/sample-extension.ts';
import { bakery } from '#backend/calls/sample.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import { extensionIn, type InstalledExtension } from '#backend/files/extension.ts';
import { newId } from '#backend/files/ids.ts';
import { addUser, fill, put, putProject } from '#backend/files/sample.ts';

const CAKE = 'Lantern lantern-0';
const EGGS = 'Buy eggs lantern-0';
const TART = { type: 'asset', name: 'Tart', assetType: 'cake', folder: 'art/tart', by: 'ann' };
let end = () => {};
afterEach(() => {
  end();
});

/** A project on a computer with these extensions. */
function bakeryOf(...extensions: readonly InstalledExtension[]) {
  const { types } = INSTALLED();
  const made = bakery(() => ({ ...broughtBy(extensions, []), extensions, types }));
  ({ end } = made);
  putProject(made.root, { extensions: extensions.map(({ id }) => ({ id, version: '0.0.0' })) });
  return made;
}

test('two asset types with one name say which extension they are from', async () => {
  const pies = extensionIn('pies', '/made-up/pies', JSON.stringify({ ...EXTENSION, id: 'pies', name: 'Pies' }));
  const { asking } = bakeryOf(installed(), pies);
  const { properties } = await asking.project();
  const named = [{ name: 'Cake (Cakes)' }, { name: 'Cake (Pies)' }];
  expect(properties.find(({ name }) => name === 'Asset type')).toMatchObject({ choices: named });
  await expect(asking.add(TART)).rejects.toThrow('Use cakes/cake or pies/cake');
  const { row } = await asking.add({ ...TART, assetType: 'Cake (Pies)' });
  expect(row).toMatchObject({ properties: { 'asset-type': ['pies/cake'] } });
});

const tagIn = (id: string, name: string, group: string) => ({ id, name, about: 'A look.', types: ['cake'], group });
const groupOf = (id: string, name: string) => ({ id, name, about: 'How it looks.' });
test('an exact ID wins over a name, and a name that several have is answered with their IDs', async () => {
  const { root, here, asking } = bakeryOf(
    installed({
      tag_groups: [groupOf('feel', 'Mood'), groupOf('mood', 'Paint')],
      tags: [...EXTENSION.tags, tagIn('warm', 'Red', 'feel'), tagIn('ruby', 'Red', 'mood')],
      properties: [{ id: 'coat', name: 'Paint', types: { asset: 'saved' }, kind: 'text' }],
    }),
  );
  const give = async (properties: Readonly<Record<string, string>>) =>
    (await asking.set({ name: CAKE, properties })).row.properties;
  expect(await give({ mood: 'Red' })).toMatchObject({ mood: ['ruby'] });
  expect(await give({ Mood: 'Red' })).toMatchObject({ mood: ['ruby'], feel: ['warm'] });
  const several = 'Paint matches 2 results. Specify one by ID: mood, cakes/coat';
  await expect(give({ Paint: 'Red' })).rejects.toThrow(several);

  await expect(give({ tags: 'Red' })).rejects.toThrow('Red is not a tag of Tags. Use Small');
  const tags = [{ id: 'cherry', name: 'Red', about: 'Like a cherry.' }];
  const saved = { format: 1, name: 'Tags', about: null, icon: null, several: true, tags, deleted: false };
  put(root, 'glopper/tags/tags.json', JSON.stringify(saved));
  await here.look('bakery');
  expect(await give({ tags: 'Red' })).toMatchObject({ tags: ['cherry'], mood: ['ruby'], feel: ['warm'] });
  expect((await asking.find({ filters: { Mood: ['Red'] } })).count).toBe(1);
  await expect(asking.find({ sort: 'Paint' })).rejects.toThrow(several);
});

test('an asset type goes by its exact ID before a name like it, and two users with one name only by their IDs', async () => {
  const [cake] = EXTENSION.asset_types;
  const asset_types = [
    { ...cake, id: 'jar' },
    { ...cake, id: 'pot', name: 'Pies jar' },
    { ...cake, id: 'cup', name: 'Jar' },
  ];
  const other = { id: 'pies', name: 'Pies', asset_types, tags: [], tools: [], validations: [] };
  const { root, here, asking } = bakeryOf(
    installed(),
    extensionIn('pies', '/made-up/pies', JSON.stringify({ ...EXTENSION, ...other })),
  );
  const typeOf = async (assetType: string, name: string) =>
    (await asking.add({ ...TART, assetType, name, folder: `art/${name}` })).row.properties;
  expect(await typeOf('pies/jar', 'one')).toMatchObject({ 'asset-type': ['pies/jar'] });
  expect(await typeOf('jar', 'two')).toMatchObject({ 'asset-type': ['pies/jar'] });
  expect(await typeOf('Pies jar', 'three')).toMatchObject({ 'asset-type': ['pies/pot'] });

  const ids = [newId(), newId()] as const;
  fill(root, (all) => {
    for (const id of ids) addUser(all, 'Rosa', id);
  });
  await here.look('bakery');
  await expect(asking.comment({ name: CAKE, text: 'Hi.', by: 'Rosa' })).rejects.toThrow('Rosa is ambiguous (');
  const { comment } = await asking.comment({ name: CAKE, text: 'Hi.', by: ids[1] });
  expect(comment.who).toMatchObject({ user: ids[1] });
});

const choiceOf = (id: string, name: string, type: string, names: Readonly<Record<string, string>>) => ({
  id,
  name,
  types: { [type]: 'saved' },
  kind: 'choice',
  choices: Object.entries(names).map(([own, called]) => ({ id: own, name: called })),
});
test('two properties or choices with one name stay two, also beside the stage of an asset', async () => {
  const { root, here, asking } = bakeryOf(installed());
  const properties = [
    choiceOf('level', 'Level', 'task', { a: 'High', b: 'Low', c: 'High' }),
    choiceOf('soon', 'Priority', 'task', { x: 'Today' }),
    choiceOf('dear', 'Priority', 'task', { y: 'Very' }),
    choiceOf('scene', 'Stage', 'asset', { hall: 'Hall' }),
  ];
  put(root, 'glopper/properties.json', JSON.stringify({ format: 2, properties }));
  await here.look('bakery');
  const { row } = await asking.set({ name: EGGS, properties: { level: 'c', soon: 'x', dear: 'y' } });
  expect(row.properties).toMatchObject({ level: ['c'], soon: ['x'], dear: ['y'] });
  const countOf = async (id: string, value: string) => (await asking.find({ filters: { [id]: [value] } })).count;
  expect([await countOf('level', 'a'), await countOf('level', 'c')]).toEqual([0, 1]);
  await expect(countOf('level', 'High')).rejects.toThrow('High matches 2 results. Specify one by ID: a, c');

  const cake = await asking.set({ name: CAKE, properties: { scene: 'hall' } });
  expect(cake.row.properties).toMatchObject({ scene: ['hall'], stage: ['bake'] });
  expect(await countOf('stage', 'bake')).toBeGreaterThan(0);
});

const lookOf = (...tags: readonly string[]) => ({
  tag_groups: [groupOf('look', 'Look')],
  tags: tags.map((id) => tagIn(id, 'Red', 'look')),
});
test('a choice keeps its own ID, whatever stands before it, and a project can name a tag group like what only validations have', async () => {
  const other = { ...EXTENSION, id: 'pies', name: 'Pies', ...lookOf('ruby', 'red') };
  const { root, here, asking } = bakeryOf(
    installed(lookOf('red')),
    extensionIn('pies', '/made-up/pies', JSON.stringify(other)),
  );
  const pie = { ...TART, assetType: 'pies/cake' };
  expect((await asking.add({ ...pie, properties: { look: 'red' } })).row.properties).toMatchObject({ look: ['red'] });
  expect((await asking.set({ name: 'Tart', properties: { look: 'ruby' } })).row.properties).toMatchObject({
    look: ['ruby'],
  });

  const tags = [{ id: 'sea', name: 'Sea', about: 'At sea.' }];
  const place = { format: 1, name: 'Runs on', about: null, icon: null, several: false, tags, deleted: false };
  put(root, 'glopper/tags/place.json', JSON.stringify(place));
  put(root, 'glopper/tags/stage.json', JSON.stringify({ ...place, name: 'Scene', tags: [{ ...tags[0], id: 'land' }] }));
  await here.look('bakery');
  expect((await asking.set({ name: 'Tart', properties: { place: 'sea' } })).row.properties).toMatchObject({
    place: ['sea'],
  });
  expect((await asking.project()).notices.join('\n')).toContain(
    'so its tags are hidden. Rename glopper/tags/stage.json to show them',
  );
});
