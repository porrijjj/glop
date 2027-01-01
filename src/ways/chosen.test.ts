/** An extension that comes with Glopper and brings types of work, which each project chooses for itself. */
import { afterEach, beforeEach, expect, onTestFinished, test } from 'vitest';
import { Here } from '#backend/calls/here.ts';
import { extensionsIn, finding } from '#backend/calls/installed.ts';
import { doing } from '#backend/calls/list.ts';
import { needsNow } from '#backend/calls/need.ts';
import { bakery, EXTENSION, newProject, put, putProject, remove } from '#backend/calls/sample.ts';
import { command } from '#ways/command.ts';
import { putBasics, TERMINAL } from '#ways/command/sample.ts';

const { format, stages } = EXTENSION;
const needs = EXTENSION.needs.slice(0, 1);
const NOTE = { id: 'note', name: 'Note', many: 'Notes', about: 'To remember.', icon: 'text' };
const approval = { by: ['person'], open_results: 'allowed' };
const ORDER = { ...NOTE, id: 'order', name: 'Order', many: 'Orders', stages: ['bake', 'pack'], approval };
const BUILT_IN = { format, needs, id: 'orders', name: 'Orders', version: '0.0.0', about: 'Orders.' };
const ORDERS = { ...BUILT_IN, stages, types: [ORDER, NOTE] };
const BUGS = { ...BUILT_IN, id: 'bugs', name: 'Bugs', types: [{ ...NOTE, id: 'bug', name: 'Bug', many: 'Bugs' }] };
const TABS = ['orders', 'bugs'].map((data) => ({ id: data, name: data, data }));

let project: ReturnType<typeof bakery>;
let [home, built] = ['', ''];
let own: ReturnType<typeof putBasics> = [];
let here: Here;
beforeEach(async () => {
  project = bakery();
  [home, built] = [newProject(), newProject()];
  for (const one of [ORDERS, BUGS]) put(built, `${one.id}/extension.json`, JSON.stringify(one));
  putBasics(built);
  own = extensionsIn(built);
  putProject(project.root, { extensions: [] });
  put(
    project.root,
    'glopper/pages.json',
    JSON.stringify({ format: 2, pages: [{ id: 'mine', name: 'Mine', tabs: TABS }] }),
  );
  here = new Here([{ id: 'bakery', folder: project.root }], finding(home, own), home);
  await type('you', '--as', 'Ann');
});
afterEach(() => {
  here.close();
  project.end();
  [home, built].forEach(remove);
});
const type = async (...argv: string[]) =>
  (await command(argv, { ...TERMINAL, folder: project.root, home, own }, finding(home, own))).text;
const add = (what: string, name: string) => type('add', what, name, '--requested-by', 'Ann', '--by', 'Ann');
/** Those that come with Glopper, as Settings shows them. */
const inSettings = async () => {
  await here.look('bakery');
  const { extensions } = await doing('installed')(here, { project: 'bakery' });
  return extensions.flatMap(({ id, isUsed, isMissing, isBuiltIn }) => (isBuiltIn ? { id, isUsed, isMissing } : []));
};

test('it is there for every project and counts only in those that list it, and nobody can uninstall it', async () => {
  const [bugs, orders] = ['bugs', 'orders'].map((id) => ({ id, isUsed: false, isMissing: true }));
  expect(await inSettings()).toEqual([bugs, orders]); // both tabs ask for one
  expect(await add('orders/order', 'Wedding')).toContain('orders/order is not a type here');

  expect(await type('install', 'orders')).toBe('Added Orders 0.0.0 (orders) to this project');
  await doing('addExtension')(here, { project: 'bakery', id: 'bugs' });
  expect(await needsNow(here, 'bakery')).toEqual(['orders', 'bugs'].map((id) => ({ id, version: '0.0.0' })));
  const used = { isUsed: true, isMissing: false };
  expect(await inSettings()).toEqual([
    { ...bugs, ...used },
    { ...orders, ...used },
  ]);
  expect(await type('extensions')).toMatch(/Orders 0\.0\.0 \(orders\) \(built-in\), in this project/u);
  expect(await type('uninstall', 'orders')).toContain('built into Glopper');
  expect(await type('install', 'basics')).toContain('built into Glopper');

  await type('uninstall', 'orders', '--from-project');
  expect(await inSettings()).toEqual([{ ...bugs, ...used }, orders]);
});

test('another extension can need it, and then the project lists both', async () => {
  const cakes = newProject();
  onTestFinished(() => remove(cakes));
  const need = { id: 'orders', version: '0.0.0' };
  put(cakes, 'extension.json', JSON.stringify({ ...BUILT_IN, id: 'cakes', name: 'Cakes', needs: [...needs, need] }));
  await type('install', cakes);
  expect((await needsNow(here, 'bakery')).map(({ id }) => id)).toEqual(['orders', 'cakes']);
});

test('one that only brings subtypes for another is chosen like any with types', async () => {
  const subtype = { id: 'place-type', name: 'Place type' };
  const reef = { id: 'reef', of: 'places/place', name: 'Reef', about: 'To dive.', stages: ['bake', 'pack'], approval };
  const places = {
    ...BUILT_IN,
    id: 'places',
    name: 'Places',
    types: [{ ...NOTE, id: 'place', many: 'Places', subtype }],
  };
  const needing = [...needs, { id: 'places', version: '0.0.0' }];
  for (const one of [places, { ...BUILT_IN, id: 'reefs', name: 'Reefs', needs: needing, stages, types: [reef] }])
    put(built, `${one.id}/extension.json`, JSON.stringify(one));
  own = extensionsIn(built);
  expect(await type('install', 'reefs')).toContain('Added Reefs 0.0.0 (reefs) to this project');
  expect((await needsNow(here, 'bakery')).map(({ id }) => id)).toEqual(['places', 'reefs']);
});

test('a tab names the list of an extension by its ID, which holds the records of its own types and no others', async () => {
  await type('install', 'orders');
  await type('install', 'bugs');
  await add('orders/order', 'Wedding');
  await add('orders/note', 'Call the florist');
  await add('bugs/bug', 'The oven smokes');
  const orders = await type('find', '--tab', 'mine/orders');
  expect(orders).toMatch(/Wedding[^]*Call the florist|Call the florist[^]*Wedding/u);
  expect(orders).not.toContain('oven');
  const bugs = await type('find', '--tab', 'mine/bugs');
  expect(bugs).toContain('The oven smokes');
  expect(bugs).not.toContain('Wedding');
});
