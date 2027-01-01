/** What a property holds that is a user, a record, a link or a moment, and what happens when that changes later. */
import { afterAll, expect, test } from 'vitest';
import { bakery, put } from '#backend/calls/sample.ts';
import * as formats from '#backend/files/formats.ts';
import * as places from '#backend/files/places.ts';
import { fill, lookAtOnce, textsIn } from '#backend/files/sample.ts';

const EGGS = 'Buy eggs lantern-0';
const LANTERN = 'Lantern lantern-0';
const { root, here, asking, end } = bakery();
afterAll(end);
put(
  root,
  'glopper/properties.json',
  JSON.stringify({
    format: 3,
    properties: [
      {
        id: 'crew',
        name: 'Crew',
        types: { 'tasks/task': 'saved', 'assets/asset': 'saved' },
        several: ['tasks/task'],
        kind: 'user',
      },
      {
        id: 'thanks',
        name: 'Thanks',
        types: { 'tasks/task': 'saved' },
        several: ['tasks/task'],
        kind: 'user',
        others: true,
      },
      { id: 'shown', name: 'Display', types: { 'tasks/task': 'saved' }, kind: 'record', of: ['assets/asset'] },
      { id: 'read', name: 'Read', types: { 'tasks/task': 'saved' }, several: ['tasks/task'], kind: 'link' },
      { id: 'beside', name: 'Beside', types: { 'assets/asset': 'saved' }, kind: 'record', of: ['assets/asset'] },
      { id: 'starts', name: 'Starts', types: { 'tasks/task': 'saved' }, kind: 'date-time' },
    ],
  }),
);

const give = async (properties: Readonly<Record<string, string | string[]>>, name = EGGS) =>
  (await asking.set({ name, properties })).row.properties;
const idOf = async (name: string) => String((await asking.show({ name })).row.id);
const textAt = (id: string) =>
  [...lookAtOnce(root).files.keys()].find((place) => place.endsWith(`-${id}/work.json`)) ?? '';
const problems = async () => (await asking.show({ name: EGGS })).problems;

test('a property takes users, records, links and moments however somebody names them, and nothing else', async () => {
  await asking.add({ type: 'user', name: 'Rosa', userType: 'person', description: 'Bakes.' });
  await asking.add({ type: 'user', name: 'Otto', userType: 'person', description: 'Sells.' });
  const [rosa, otto, lantern] = await Promise.all(['Rosa', 'Otto', LANTERN].map(idOf));
  expect(await give({ crew: ['rosa', 'Otto', 'Rosa'], thanks: ['Otto', 'Aunt May'], shown: LANTERN })).toMatchObject({
    crew: [rosa, otto],
    thanks: [otto, 'Aunt May'],
    shown: [lantern],
  });
  const read = ['https://a.example/recipes/round%20cake', 'https://a.example/pulls/12'] as const;
  expect(await give({ read: [...read], starts: '2026-03-12T20:00+01:00' })).toMatchObject({
    read: {
      several: [
        { name: 'round cake', link: read[0] },
        { name: '#12', link: read[1] },
      ],
    },
    starts: '2026-03-12T19:00:00.000Z',
  });
  expect((await asking.find({ filters: { crew: ['Otto'], shown: [LANTERN] } })).count).toBe(1);

  await expect(give({ crew: 'Aunt May' })).rejects.toThrow('No user on the team is named Aunt May');
  await expect(give({ crew: ['Rosa', 'Otto'] }, LANTERN)).rejects.toThrow('Crew takes only one value, not Rosa, Otto');
  await expect(give({ shown: 'Rosa' })).rejects.toThrow('Rosa is not an asset');
  await expect(give({ read: 'https://me:secret@localhost' })).rejects.toThrow('Read: URL must not include a username');
  await expect(give({ starts: '2026-02-30 20:00' })).rejects.toThrow('Starts requires a date and time (such as');
});

test.each(['a.example/pull/12', 'javascript:alert(1)//12'])(
  'an address that is none is one problem of its task, leads nowhere and stops nothing else, as with %s',
  async (address) => {
    const file = textAt(await idOf(EGGS));
    const before = textsIn(root).text(file);
    const wrong = before
      .replace('"branch": null', '"branch": "eggs"')
      .replace('"pull-request": null', `"pull-request": "${address}"`)
      .replace('"files": []', `"files": [{ "link": "${address}" }]`);
    put(root, file, wrong);
    await here.look('bakery');

    const said = await asking.show({ name: EGGS });
    expect(said.problems).toEqual([
      expect.stringContaining(`files.0.link: ${address} is not a valid web URL\nproperties.pull-request`),
    ]);
    expect(JSON.stringify({ ...said, problems: [], row: said.row.properties })).not.toContain(address);
    expect(said.row.properties).toMatchObject({ branch: ['eggs'] });
    expect((await asking.find({ words: EGGS })).count).toBe(1);
    await asking.project();
    put(root, file, before);
    await here.look('bakery');
  },
);

test('a record cannot hold itself, and one that does in its file is a problem', async () => {
  const id = await idOf(LANTERN);
  await expect(give({ beside: LANTERN }, LANTERN)).rejects.toThrow('cannot reference itself');
  fill(root, (all) => {
    all.edit(formats.staged, textAt(id), (now) => ({ ...now, properties: { beside: id } }));
  });
  await here.look('bakery');
  const { problems: wrong, row } = await asking.show({ name: LANTERN });
  expect(wrong).toEqual([expect.stringContaining(`${LANTERN} cannot reference itself in Beside`)]);
  expect(row.properties).not.toHaveProperty('beside');
  await asking.set({ name: LANTERN, properties: { beside: null } });
});

test('a record that is deleted later is named as a problem until somebody removes it, and a user who left stays', async () => {
  const [rosa = '', otto] = await Promise.all(['Rosa', 'Otto'].map(idOf));
  const { path = '' } = await asking.show({ name: LANTERN });
  fill(root, (all) => {
    all.edit(formats.user, places.newUser('Rosa', rosa), (now) => ({ ...now, archived: true }));
    all.happened(path, { what: 'deleted' });
  });
  await here.look('bakery');
  expect(await problems()).toEqual([
    `Display on ${EGGS} references deleted asset ${LANTERN}. Choose another or remove it.`,
  ]);
  const { properties } = (await asking.show({ name: EGGS })).row;
  expect(properties).toMatchObject({ crew: [rosa, otto] });
  expect(properties).not.toHaveProperty('shown');
  await asking.set({ name: EGGS, properties: { shown: null } });
  expect(await problems()).toEqual([]);
});

test('a property with a filter that one of its types never fits is refused', async () => {
  const other = bakery();
  const glaze = { id: 'glaze', name: 'Glaze', kind: 'text', filter: { 'assets/asset-type': 'cakes/cake' } };
  const properties = [{ ...glaze, types: { 'assets/asset': 'saved', 'tasks/task': 'saved' } }];
  put(other.root, places.PROPERTIES, JSON.stringify({ format: 3, properties }));
  const { notices } = await other.asking.project();
  other.end();
  expect(notices.join('\n')).toContain('Property Glaze: assets/asset-type does not exist for tasks/task');
});
