/** How things that have the same name, or a name like the ID of another, are told apart. */
import { afterEach, expect, test } from 'vitest';
import { EXTENSION, installed } from '#backend/cache/sample-extension.ts';
import { sameNames } from '#backend/cache/wrong-names.ts';
import { bakery, computerWith, OURS, aCake } from '#backend/calls/sample.ts';
import { extensionIn, type InstalledExtension } from '#backend/files/extension.ts';
import { newId } from '#backend/files/ids.ts';
import { addUser, fill, put, addProject, putProject } from '#backend/files/sample.ts';
import { optionFor } from '#calls/option.ts';

const CAKE = 'Lantern lantern-0';
const EGGS = 'Buy eggs lantern-0';
const TART = aCake('Tart', 'art/tart');
let end = () => {};
afterEach(() => {
  end();
});

/** A project on a computer with these extensions. */
function bakeryOf(...extensions: readonly InstalledExtension[]) {
  const made = bakery(() => computerWith(...extensions));
  ({ end } = made);
  addProject(made.root, ...extensions.map(({ id }) => id));
  return made;
}

test('two asset types with one name say which extension they are from', async () => {
  const pies = extensionIn('pies', '/made-up/pies', JSON.stringify({ ...EXTENSION, id: 'pies', name: 'Pies' }), OURS);
  const { asking } = bakeryOf(installed(), pies);
  const { properties } = await asking.project();
  const named = [{ name: 'Cake (Cakes)' }, { name: 'Cake (Pies)' }];
  expect(properties.find(({ name }) => name === 'Asset type')).toMatchObject({ choices: named });
  await expect(asking.add(TART)).rejects.toThrow('Use cakes/cake or pies/cake');
  const { row } = await asking.add({ ...TART, properties: { 'requested-by': 'ann', 'asset-type': 'Cake (Pies)' } });
  expect(row).toMatchObject({ properties: { 'assets/asset-type': ['pies/cake'] } });
});

const lookOf = (id: string, name: string, ...reds: readonly string[]) => ({
  id,
  name,
  types: { 'assets/asset': 'saved' },
  kind: 'choice',
  choices: reds.map((one) => ({ id: one, name: 'Red' })),
});
test('an exact ID wins over a name, and a name that several have is answered with their IDs', async () => {
  const { root, here, asking } = bakeryOf(
    installed({
      properties: [
        lookOf('feel', 'Mood', 'warm'),
        lookOf('mood', 'Paint', 'ruby'),
        { id: 'coat', name: 'Paint', types: { 'assets/asset': 'saved' }, kind: 'text' },
      ],
    }),
  );
  const give = async (properties: Readonly<Record<string, string>>) =>
    (await asking.set({ name: CAKE, properties })).row.properties;
  expect(await give({ 'cakes/mood': 'Red' })).toMatchObject({ 'cakes/mood': ['ruby'] });
  expect(await give({ Mood: 'Red' })).toMatchObject({ 'cakes/mood': ['ruby'], 'cakes/feel': ['warm'] });
  const several = 'Paint matches 2 results. Specify one by ID: cakes/mood, cakes/coat';
  await expect(give({ Paint: 'Red' })).rejects.toThrow(several);

  await expect(give({ tags: 'Red' })).rejects.toThrow('Red is not a value of Tags. Use Small');
  const choices = [{ property: 'assets/tags', choices: [{ id: 'cherry', name: 'Red' }] }];
  put(root, 'glopper/properties.json', JSON.stringify({ format: 3, properties: [], choices }));
  await here.look('bakery');
  expect(await give({ tags: 'Red' })).toMatchObject({ 'assets/tags': ['cherry'], 'cakes/mood': ['ruby'] });
  expect((await asking.find({ filters: { Mood: ['Red'] } })).count).toBe(1);
  await expect(asking.find({ sort: 'Paint' })).rejects.toThrow(several);
});

test('what somebody says for one property under two names is all said for it', async () => {
  const { root, here, asking } = bakeryOf(installed());
  const choices = [{ property: 'assets/tags', choices: [{ id: 'cherry', name: 'Cherry' }] }];
  put(root, 'glopper/properties.json', JSON.stringify({ format: 3, properties: [], choices }));
  await here.look('bakery');
  const both = { tags: ['cherry'], 'assets/tags': ['cakes/small'] };
  const { row } = await asking.set({ name: CAKE, properties: both });
  expect(row.properties).toMatchObject({ 'assets/tags': ['cherry', 'cakes/small'] });
  await asking.set({ name: CAKE, properties: { tags: 'cherry' } });
  expect((await asking.find({ filters: both })).count).toBe(1);
  const two = asking.set({ name: EGGS, properties: { branch: 'pies', Branch: 'jars' } });
  await expect(two).rejects.toThrow('Branch takes only one value, not pies, jars');
  await expect(asking.set({ name: EGGS, properties: { branch: 'pies', Branch: null } })).rejects.toThrow('pies, none');
});

test('an asset type goes by its exact ID before a name like it, and two users with one name only by their IDs', async () => {
  const [cake] = EXTENSION.types;
  const types = [
    { ...cake, id: 'jar' },
    { ...cake, id: 'pot', name: 'Pies jar' },
    { ...cake, id: 'cup', name: 'Jar' },
  ];
  const other = { id: 'pies', name: 'Pies', types, choices: [], tools: [], validations: [] };
  const { root, here, asking } = bakeryOf(
    installed(),
    extensionIn('pies', '/made-up/pies', JSON.stringify({ ...EXTENSION, ...other }), OURS),
  );
  const typeOf = async (assetType: string, name: string) =>
    (
      await asking.add({
        ...TART,
        properties: { 'requested-by': 'ann', 'asset-type': assetType },
        name,
        folder: `art/${name}`,
      })
    ).row.properties;
  expect(await typeOf('pies/jar', 'one')).toMatchObject({ 'assets/asset-type': ['pies/jar'] });
  expect(await typeOf('jar', 'two')).toMatchObject({ 'assets/asset-type': ['pies/jar'] });
  expect(await typeOf('Pies jar', 'three')).toMatchObject({ 'assets/asset-type': ['pies/pot'] });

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
    choiceOf('level', 'Level', 'tasks/task', { a: 'High', b: 'Low', c: 'High' }),
    choiceOf('soon', 'Priority', 'tasks/task', { x: 'Today' }),
    choiceOf('dear', 'Priority', 'tasks/task', { y: 'Very' }),
    choiceOf('scene', 'Stage', 'assets/asset', { hall: 'Hall' }),
  ];
  put(root, 'glopper/properties.json', JSON.stringify({ format: 3, properties }));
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

test('a choice keeps its own ID, whatever stands before it, and a project can name a property like what only validations have', async () => {
  const other = {
    ...EXTENSION,
    id: 'pies',
    name: 'Pies',
    properties: [{ ...lookOf('look', 'Look', 'ruby', 'red'), filter: { 'assets/asset-type': 'pies/cake' } }],
  };
  const { root, here, asking } = bakeryOf(
    installed({ properties: [{ ...lookOf('look', 'Look', 'red'), filter: { 'assets/asset-type': 'cakes/cake' } }] }),
    extensionIn('pies', '/made-up/pies', JSON.stringify(other), OURS),
  );
  const pie = { ...TART, properties: { 'requested-by': 'ann', 'asset-type': 'pies/cake' } };
  expect((await asking.add({ ...pie, properties: { ...pie.properties, look: 'red' } })).row.properties).toMatchObject({
    'pies/look': ['red'],
  });
  expect((await asking.set({ name: 'Tart', properties: { look: 'ruby' } })).row.properties).toMatchObject({
    'pies/look': ['ruby'],
  });

  const place = choiceOf('place', 'Runs on', 'assets/asset', { sea: 'Sea' });
  put(root, 'glopper/properties.json', JSON.stringify({ format: 3, properties: [place] }));
  await here.look('bakery');
  expect((await asking.set({ name: 'Tart', properties: { place: 'sea' } })).row.properties).toMatchObject({
    place: ['sea'],
  });
});

const textOf = (id: string, name: string) => ({ id, name, kind: 'text', types: { work: 'saved' } });
test('a property called like an option or like another one is told apart, and only whoever can rename it is told', async () => {
  const cakes = installed({ properties: [textOf('description', 'Short text'), textOf('epic', 'Epic')] });
  const { root, here, asking } = bakeryOf(cakes);
  put(
    root,
    'glopper/properties.json',
    JSON.stringify({ format: 3, properties: [textOf('party', 'Epic'), textOf('description', 'Long text')] }),
  );
  await here.look('bakery');
  const { properties, notices } = await asking.project();
  expect(properties.map(({ name }) => name).filter((name) => name.startsWith('Epic'))).toEqual([
    'Epic (Tasks)',
    'Epic (This project)',
    'Epic (Cakes)',
  ]);
  expect(optionFor('cakes/description', properties)).toBe('cakes/description');
  expect(notices.join('\n')).toContain('Property Epic: tasks/epic has the same name');
  expect(notices.join('\n')).toContain('Property Long text conflicts with the reserved glopper option --description');
  expect(sameNames(computerWith(cakes), []).map(([extension]) => extension)).toEqual(['cakes']);
});

test('a project without any type of work can still have tabs about work', async () => {
  const { root, here, asking } = bakeryOf();
  putProject(root, { extensions: [] });
  await here.look('bakery');
  expect((await asking.project()).notices.join('\n')).not.toContain('status-category');
  await asking.find({ group: 'status-category', sort: 'at' });
});
