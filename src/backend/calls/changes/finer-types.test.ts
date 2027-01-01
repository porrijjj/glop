/** A type of an extension with finer types and files in the project, as an asset has them. Another extension brings one of those. */
import { afterEach, beforeEach, expect, test } from 'vitest';
import { EXTENSION, INSTALLED, installed } from '#backend/cache/sample-extension.ts';
import { bakery } from '#backend/calls/sample.ts';
import { Working } from '#backend/calls/sample-steps.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import { extensionIn } from '#backend/files/extension.ts';
import { addProject, copyFolder, put } from '#backend/files/sample.ts';

const STAGED = { about: 'To visit.', stages: ['bake'], approval: { by: ['person'], open_results: 'allowed' } };
const PLACE = {
  id: 'place',
  name: 'Place',
  many: 'Places',
  about: 'Somewhere to go.',
  icon: 'layers',
  subtype: { id: 'place-type', name: 'Place type' },
  files: 'project',
};
const PIER = { ...STAGED, id: 'pier', of: 'place', name: 'Pier' };
const SAYS = 'cakes/place-type';
const VISITS = {
  id: 'piers',
  name: 'Piers',
  kind: 'number',
  types: { user: { count: { by: 'assignee', filter: { [SAYS]: 'cakes/pier' } } } },
};
const CAKES = installed({
  types: [...EXTENSION.types, PLACE, PIER],
  properties: [
    {
      id: 'wood',
      name: 'Wood',
      kind: 'choice',
      types: { 'cakes/place': 'saved' },
      filter: { [SAYS]: 'cakes/pier' },
      choices: [{ id: 'oak', name: 'Oak' }],
    },
    VISITS,
  ],
});
const [glopper] = EXTENSION.needs;
/** Another extension, with finer types of that place. */
const reefsWith = (...types: readonly object[]) => {
  const { format, stages } = EXTENSION;
  const needs = [glopper, { id: 'cakes', version: '1.0.0' }];
  const said = { format, id: 'reefs', name: 'Reefs', version: '1.0.0', about: 'Dive.', needs, types, stages };
  return extensionIn('reefs', '/made-up/reefs', JSON.stringify({ ...said, stages: stages.slice(0, 1) }), [CAKES]);
};
const REEF = { ...STAGED, id: 'reef', of: 'cakes/place', name: 'Reef' };

let project: ReturnType<typeof bakery>;
let here = [CAKES, reefsWith(REEF)];
beforeEach(() => {
  here = [CAKES, reefsWith(REEF)];
  project = bakery(() => ({ ...broughtBy(here, []), extensions: here, types: INSTALLED().types }));
  addProject(project.root, 'cakes', 'reefs');
});
afterEach(() => {
  project.end();
});
const place = (name: string, type: string, more: object = {}) => ({
  type: 'place',
  name,
  folder: `world/${name}`,
  by: 'ann',
  properties: { 'requested-by': 'Ann', assignee: 'Theo', 'place-type': type, ...more },
});

test('its records are of a finer type of any extension, which has the stages, and are found by it', async () => {
  const { asking, root } = project;
  await asking.add(place('old', 'pier', { wood: 'oak' }));
  await asking.add(place('coral', 'reef'));
  expect((await asking.show({ name: 'Theo' })).row.properties).toMatchObject({ 'cakes/piers': 1 });
  put(root, 'world/old/plan.txt', 'Planks');
  await new Working(asking).finish({ name: 'old', stage: 'bake' }, ['world/old/plan.txt']);
  const { row, problems } = await asking.show({ name: 'old' });
  expect({ row, problems }).toMatchObject({
    row: { type: 'cakes/place', status: 'done', properties: { [SAYS]: ['cakes/pier'] } },
    problems: [],
  });
  expect(await asking.find({ filters: { 'place-type': ['reef'] } })).toMatchObject({
    count: 1,
    lines: [{ row: { name: 'coral' } }],
  });
});

test('the list of its extension knows the finer types of every other', async () => {
  const { asking, root, here: open } = project;
  const tabs = [{ id: 'cakes', name: 'Cakes', data: 'cakes' }];
  put(root, 'glopper/pages.json', JSON.stringify({ format: 1, pages: [{ id: 'mine', name: 'Mine', tabs }] }));
  await open.look('bakery');
  await asking.add(place('old', 'pier'));
  await asking.add(place('coral', 'reef'));
  expect(await asking.find({ tab: 'mine/cakes', filters: { 'place-type': ['reef'] } })).toMatchObject({
    count: 1,
    lines: [{ row: { name: 'coral' } }],
  });
});

test('its folder is in the project, and a copy of it becomes one of its own', async () => {
  const { asking, root, here: open } = project;
  await asking.add(place('old', 'pier'));
  await expect(asking.add(place('old', 'pier'))).rejects.toThrow('is already used by another record');
  copyFolder(root, 'world/old', 'world/copy');
  await open.look('bakery');
  await asking.newId({ folder: 'world/copy' });
  expect((await asking.show({ name: 'copy' })).row).toMatchObject({ type: 'cakes/place' });
});

test('a record whose subtype belongs to another type now says so, stays as it is, and is fine again once it fits', async () => {
  const { asking, here: open } = project;
  await asking.add(place('old', 'pier'));
  const before = await asking.show({ name: 'old' });
  const spot = { ...PLACE, id: 'spot', name: 'Spot', many: 'Spots', subtype: { id: 'spot-type', name: 'Spot type' } };
  here = [installed({ types: [...EXTENSION.types, PLACE, spot, { ...PIER, of: 'spot' }] })];
  await open.look('bakery');
  const { row, problems } = await asking.show({ name: 'old' });
  expect({ row, problems }).toMatchObject({
    row: { type: 'cakes/place', status: 'invalid' },
    problems: [expect.stringContaining('Pier is not a subtype of cakes/place in the installed version of Cakes')],
  });
  await expect(asking.move({ name: 'old', stage: 'bake', status: 'in progress' })).rejects.toThrow(
    'Pier is not a subtype',
  );
  await expect(asking.fork({ name: 'old', stage: 'bake', folder: 'world/new' })).rejects.toThrow(
    'Pier is not a subtype',
  );
  here = [CAKES];
  await open.look('bakery');
  expect(await asking.show({ name: 'old' })).toMatchObject({ row: before.row, problems: [] });
});

test('it needs what it says, and only the long ID tells two apart', async () => {
  const { asking } = project;
  const { folder, ...without } = place('old', 'pier');
  await expect(asking.add(without)).rejects.toThrow('folder');
  await expect(asking.add({ ...without, folder, properties: { 'requested-by': 'Ann' } })).rejects.toThrow('place type');
  await expect(asking.add(place('coral', 'reef', { wood: 'oak' }))).rejects.toThrow(
    'wood is not a property of a place',
  );
  here = [CAKES, reefsWith(REEF, { ...REEF, id: 'pier', name: 'Pier' })];
  await project.here.look('bakery');
  await expect(asking.add(place('old', 'pier'))).rejects.toThrow('Use cakes/pier or reefs/pier');
  await asking.add(place('old', 'reefs/pier'));
});

test.each([
  [[{ ...REEF, of: 'cakes/cake' }], 'Type reef: of cannot be cakes/cake. Use asset or cakes/place, or remove of'],
  [[{ ...PLACE, subtype: { id: 'asset-type', name: 'Kind' } }], 'Property ID asset-type is reserved'],
  [[{ ...PLACE, stages: ['bake'] }], 'types.0.stages: only for a type without a subtype; remove it'],
])('one that cannot be says why: %j', (types, why) => {
  const { why: unread = '', problems } = reefsWith(...types);
  expect([unread, ...problems].join('\n')).toContain(why);
});
