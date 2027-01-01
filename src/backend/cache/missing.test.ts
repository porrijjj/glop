import { afterEach, beforeEach, expect, test } from 'vitest';
import * as formats from '#backend/files/formats.ts';
import { textOf } from '#backend/files/places.ts';
import { fill, lookAt, put, putProject, remove, NEEDED } from '#backend/files/sample.ts';
import type { Installed } from './from.ts';
import { namingIn } from './missing.ts';
import { Project } from './project.ts';
import { INSTALLED, OURS } from './sample-extension.ts';
import { look } from './sample-open.ts';
import { RandomProject } from './sample.ts';

const NOTHING: Installed = { ...INSTALLED(), extensions: OURS };

let root = '';
let open: Project;
let here = INSTALLED();
beforeEach(() => {
  ({ root } = new RandomProject(1));
  here = INSTALLED();
  open = new Project('bakery', root, () => here);
});
afterEach(() => {
  open.close();
  remove(root);
});

const lists = (...extensions: formats.Project['extensions']) =>
  putProject(root, { extensions: [...NEEDED, ...extensions] });
const missing = async () => {
  await look(open);
  return open.ask((now) => namingIn(now, here).missing).map(({ id, usedBy }) => [id, usedBy]);
};
/** Gives a task a value of a property that an extension brings. */
function paint(property: string) {
  const [task] = lookAt(root).found.records.values();
  fill(root, (all) => {
    all.edit(formats.byHand, textOf(task?.place ?? ''), (now) => ({
      ...now,
      properties: { [property]: 'red' },
    }));
  });
}
const page = (tab: object) => {
  const pages = [{ id: 'work', name: 'Work', tabs: [{ id: 'all', name: 'All', data: 'work', ...tab }] }];
  put(root, 'glopper/pages.json', JSON.stringify({ format: 2, pages }));
};

test('an extension is missing while its assets are there and the project does not list it, or nobody has it here', async () => {
  const cakes = { id: 'cakes', version: '1.0.0' };
  lists(cakes);
  expect(await missing()).toEqual([]);
  expect(open.ask((now) => namingIn(now, here)).usedBy('cakes')).toBe('1 asset');
  lists();
  expect(await missing()).toEqual([['cakes', '1 asset']]);
  here = NOTHING;
  expect(await missing()).toEqual([['cakes', '1 asset']]);
  lists(cakes, { id: 'pies', version: '1.0.0' }); // which nothing names
  expect(await missing()).toEqual([
    ['cakes', '1 asset'],
    ['pies', undefined],
  ]);
});

test('one that is too old or broken is not missing, and nobody says so of any while they cannot be read', async () => {
  lists({ id: 'cakes', version: '900.0.0' });
  expect(await missing()).toEqual([]);
  lists();
  here = { ...NOTHING, whyUnknown: 'Could not read the list' };
  expect(await missing()).toEqual([]);
  here = INSTALLED();
  put(root, 'glopper/project.json', '{');
  expect(await missing()).toEqual([]);
});

test('records that name one count before the pages and properties that do', async () => {
  lists({ id: 'cakes', version: '1.0.0' });
  const properties = [{ id: 'paint', name: 'Paint', types: { 'tasks/task': 'saved' }, kind: 'flags/stripes' }];
  put(root, 'glopper/properties.json', JSON.stringify({ format: 3, properties }));
  expect(await missing()).toEqual([['flags', '1 property']]);
  page({ views: ['list', 'flags/pennants'], filter: { branch: ['ideas/new'], 'assets/asset-type': ['maps/island'] } });
  expect(await missing()).toEqual([
    ['flags', '1 tab, 1 property'],
    ['maps', '1 tab'],
  ]);
  page({ icon: 'signs/arrow' });
  expect(await missing()).toEqual([
    ['flags', '1 property'],
    ['signs', '1 tab'],
  ]);
  page({ filter: { 'assets/asset-type': ['maps/island'] } });
  paint('flags/colors');
  expect(await missing()).toEqual([
    ['flags', '1 task'],
    ['maps', '1 tab'],
  ]);
});
