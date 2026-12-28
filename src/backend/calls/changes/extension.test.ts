/** What happens to the assets of an extension when its file is wrong, or asks for more. */
import { afterEach, expect, test } from 'vitest';
import { EXTENSION, INSTALLED, installed } from '#backend/cache/sample-extension.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import { extensionsIn, finding } from '#backend/extensions/file-types.ts';
import { bakery } from '#backend/calls/sample.ts';
import { WORK } from '#backend/files/first-page.ts';
import { put, putProject } from '#backend/files/sample.ts';

const CAKE = 'Lantern lantern-0';
const ASSETS = { filters: { type: ['asset'] } };
const TART = { type: 'asset', name: 'Tart', assetType: 'cake', folder: 'art/tart', by: 'ann' };
let end = () => {};
afterEach(() => {
  end();
});

/** A project on a computer whose extension says something else. */
function bakeryWith(other: object) {
  const extensions = [installed(other)];
  const { types } = INSTALLED();
  const made = bakery(() => ({ ...broughtBy(extensions, []), extensions, types }));
  ({ end } = made);
  return made;
}

test.each([
  [{ stages: [...EXTENSION.stages, { ...EXTENSION.stages[0], id: 'fry' }] }, 'Stage fry is not used by any type'],
  [{ tools: [{ ...EXTENSION.tools[0], run: ['oven'] }] }, 'programs: unknown program oven'],
])(
  'the assets of an extension with a mistake are shown, but nobody changes them before it is corrected: %j',
  async (other, wrong) => {
    const { asking } = bakeryWith(other);
    const why = `Cannot change assets of Cakes until this is fixed: ${wrong}`;
    expect((await asking.project()).notices.join('\n')).toContain(why);
    expect((await asking.show({ name: CAKE })).asset?.steps.length).toBeGreaterThan(0);
    await expect(asking.live({ name: CAKE, part: 'base', files: ['base.txt'] })).rejects.toThrow(why);
    await expect(asking.add(TART)).rejects.toThrow(why);
  },
);

test.each([
  [{ stages: 'bake' }, 'Could not read extension cakes (/made-up/cakes/extension.json): stages'],
  [
    { needs: [{ id: 'glopper', version: '900.0.0' }], stages: 'new' },
    'Cakes 1.2.0 needs Glopper 900.0.0 or newer, and you have ',
  ],
  [{ needs: [{ id: 'pies', version: '1.0.0' }] }, 'needs.0.id: needs can only list glopper'],
])('without an extension that works, its assets stay, and nobody changes them: %j', async (other, why) => {
  const { asking } = bakeryWith(other);
  const { notices, extensions } = await asking.project();
  expect(notices.join('\n')).toContain(why);
  expect(extensions).toMatchObject([{ id: 'cakes', problems: [expect.stringContaining(why)] }]);
  expect((await asking.find(ASSETS)).count).toBeGreaterThan(0);
  const { row, files } = await asking.show({ name: CAKE });
  expect(row).toMatchObject({ status: 'invalid', properties: { 'asset-type': ['cakes/cake'] } });
  expect(files?.length).toBeGreaterThan(0);
  await expect(asking.comment({ name: CAKE, text: 'Hi.', by: 'ann' })).rejects.toThrow(why);
  await expect(asking.add(TART)).rejects.toThrow(why);
});

test.each([
  [
    'type',
    { asset_types: [{ ...EXTENSION.asset_types[0], id: 'pie' }], tags: [], tools: [], validations: [] },
    'Unknown asset type cakes/cake',
  ],
  [
    'stage',
    {
      asset_types: [{ ...EXTENSION.asset_types[0], stages: ['fry', 'pack'] }],
      stages: [{ ...EXTENSION.stages[0], id: 'fry' }, EXTENSION.stages[1]],
      tools: [],
      validations: [],
    },
    'stage bake is not in asset type cake',
  ],
])('the files of an asset stay in sight when its extension calls its %s something else', async (_, other, why) => {
  const { asking } = bakeryWith(other);
  const { row, files, problems } = await asking.show({ name: CAKE });
  expect(row).toMatchObject({ status: 'invalid' });
  expect(problems.join('\n')).toContain(why);
  expect(files?.length).toBeGreaterThan(0);
});

test('a project can list the extensions that come with Glopper, and nobody has to install them', async () => {
  const own = extensionsIn(`${import.meta.dirname}/../../../../extensions`);
  const { root, asking, end: over } = bakery(() => finding(root, own)());
  end = over;
  const extensions = own.map(({ id, version = '' }) => ({ id, version }));
  putProject(root, { extensions });
  const project = await asking.project();
  expect(project.extensions).toEqual(own.map(({ id, name }) => ({ id, name, problems: [] })));
  expect(project.notices.join('\n')).not.toContain('isn’t installed');
});

test('an asset needs the fields that its extension requires', async () => {
  const asset = { type: 'object', properties: { guests: { type: 'integer' } }, required: ['guests'] };
  const { asking } = bakeryWith({ data: { asset } });
  await expect(asking.add(TART)).rejects.toThrow("must have required property 'guests'");
});

const cake = { type: 'object', properties: { above: { $ref: '#/$defs/cake' } } };
test.each([
  [{ type: 'round' }, 'schema is invalid'],
  [{ $ref: '#' }, 'unknown schema reference #'],
  [{ $dynamicRef: '#' }, 'JSON Schema keyword $dynamicRef is not supported'],
  [{ ...cake, $defs: { cake } }, '#/$defs/cake leads back to itself'],
  [{ properties: { note: { type: 'string', pattern: '^(a+)+$' } } }, 'JSON Schema keyword pattern is not supported'],
])('an extension whose fields nobody could check is named before it has an asset: %j', async (asset, why) => {
  const { asking } = bakeryWith({ data: { asset } });
  expect((await asking.project()).notices.join('\n')).toContain(`Invalid asset data schema: ${why}`);
  await expect(asking.add(TART)).rejects.toThrow(why);
});

test('an icon that Glopper does not have is named, and what asked for it is still shown', async () => {
  const { root, asking } = bakeryWith({});
  const tabs = [{ id: 'all', name: 'All', icon: 'ladle', data: 'tasks', group: 'status', sort: 'name' }];
  put(
    root,
    'glopper/pages.json',
    JSON.stringify({ format: 1, pages: [{ id: 'mine', name: 'Mine', icon: 'spoon', tabs }] }),
  );
  const { pages, notices } = await asking.project();
  expect(notices.filter((one) => one.startsWith('glopper/pages.json'))).toEqual([
    expect.stringMatching(/Page Mine: .*spoon/u),
    expect.stringMatching(/Tab All: .*ladle/u),
  ]);
  expect(pages).toMatchObject([{ name: 'Mine', tabs: [{ name: 'All' }] }]);
});

const LADLE = { 24: 'M5 3v18', 13: 'M3.5 1.5v10a1 1 0 01 2 0z' };
test('a project can use the icons of its extensions by their whole names', async () => {
  const { root, asking } = bakeryWith({ icons: { ladle: LADLE } });
  const tabs = ['cakes/ladle', 'cakes/spoon', 'pies/ladle'].map((icon, at) => ({
    id: `${at}`,
    name: icon,
    icon,
    data: 'tasks',
  }));
  put(root, 'glopper/pages.json', JSON.stringify({ format: 1, pages: [{ id: 'mine', name: 'Mine', tabs }] }));
  const { icons, pages, notices } = await asking.project();
  expect(icons).toEqual({ 'cakes/ladle': LADLE });
  expect(pages[0]?.tabs.map(({ icon }) => icon)).toEqual(['cakes/ladle', undefined, undefined]);
  expect(notices.filter((one) => one.includes('icon'))).toEqual([
    'glopper/pages.json: Tab cakes/spoon: unknown icon cakes/spoon. Use cakes/ladle',
    'glopper/pages.json: Tab pies/ladle: icon pies/ladle is not available here. Fix the name or add its extension to this project',
  ]);
});

const WHISK = { id: 'whisk', name: 'Whisk', icon: 'cakes/ladle', lines: 'none', page: 'page/whisk.js' };
test.each([
  [{ icons: { ladle: { 24: 'a spoon' } } }, 'icons.ladle.24: use the d value of an SVG path'],
  [{ icons: { ladle: { 24: 'M5 3v' } } }, 'icons.ladle.24: use the d value of an SVG path'],
  [{ icons: { ladle: { 24: 'M5 3' } } }, 'icons.ladle.24: use the d value of an SVG path'],
  [{ icons: { ladle: { 13: 'M5 3v11' } } }, 'icons.ladle.13: keep every point between 0 and 13'],
  [{ icons: { ladle: { 16: 'M5 3v11' } } }, 'icons.ladle: unknown size 16; use 24 or 13'],
  [{ icons: { ladle: {} } }, 'icons.ladle: add an SVG path for 24 or 13'],
  [{ views: [WHISK] }, 'View Whisk: unknown icon cakes/ladle; fix the name or add it'],
  [{ views: [{ ...WHISK, icon: 'pies/ladle' }] }, 'View Whisk: cannot use icon pies/ladle; an extension can only use'],
])('an extension with a wrong icon cannot be used, and says why: %j', async (other, why) => {
  const { asking } = bakeryWith(other);
  expect((await asking.project()).notices.join('\n')).toContain(why);
});

test.each([[{}], [{ needs: [{ id: 'glopper', version: '900.0.0' }] }]])(
  'a page of the project for some asset types has all of their assets, also while nobody can use their extension: %j',
  async (other) => {
    const { root, asking } = bakeryWith(other);
    const tabs = ['assets', 'activity'].map((data) => ({ id: data, name: data, data }));
    const page = { id: 'mine', name: 'Mine', filter: { 'asset-type': ['cakes/cake'] }, tabs };
    put(root, 'glopper/pages.json', JSON.stringify({ format: 1, pages: [page] }));
    expect((await asking.project()).notices.filter((one) => one.includes('pages.json'))).toEqual([]);
    const { count } = await asking.find(ASSETS);
    expect((await asking.find({ tab: 'mine/assets' })).count).toBe(count);
    expect((await asking.find({ tab: 'mine/activity' })).count).toBeGreaterThan(count);
  },
);

test('a section or a tab of an extension lists what belongs to a record of its types', async () => {
  const asked = { id: 'asked', name: 'Asked for', data: 'work', by: ['requested-by'], types: ['user'] };
  const sections = [
    { ...asked, before: 'activity' },
    { ...asked, id: 'pies', data: 'pies.assets' },
  ]; // pies aren't here
  const { asking } = bakeryWith({ sections, tabs: [{ ...asked, id: 'board' }] });
  const setup = await asking.project();
  expect(setup.sections.map(({ id }) => id).slice(-3)).toEqual(['properties', 'cakes/asked', 'activity']);
  expect(setup.recordTabs).toMatchObject([
    { id: 'work' },
    { id: 'instructions' },
    { id: 'cakes/board', tab: { first: 'grid' } },
  ]);
  const of = async (name: string) =>
    (await asking.show({ name })).sections.filter(({ id }) => id.startsWith('cakes/')).map(({ count }) => count);
  const { count } = await asking.find({ tab: 'Ann/cakes/asked' });
  expect(count).toBeGreaterThan(0);
  expect((await asking.find({ tab: 'Ann/cakes/board' })).count).toBe(count);
  expect(await of('Ann')).toEqual([count, count]);
  expect(await of(CAKE)).toEqual([]);
});

test('a view without records has a tab for itself, and a tab that mixes this up is named', async () => {
  const notes = { id: 'notes', name: 'Notes', icon: 'text', lines: 'none', page: 'page/notes.js' };
  const { root, asking } = bakeryWith({ views: [notes, { ...notes, id: 'more' }] });
  const tabs = [
    { id: 'alone', name: 'Alone', views: ['cakes/notes'] },
    { id: 'both', name: 'Both', data: 'tasks', views: ['cakes/notes', 'board'] },
    { id: 'two', name: 'Two', views: ['cakes/notes', 'cakes/more'] },
    { id: 'board', name: 'Board', views: ['board'] },
    { id: 'empty', name: 'Empty' },
  ];
  put(root, 'glopper/pages.json', JSON.stringify({ format: 1, pages: [{ id: 'mine', name: 'Mine', tabs }] }));
  const { pages, notices } = await asking.project();
  expect(pages[0]?.tabs).toMatchObject([
    { id: 'alone', views: ['cakes/notes'], first: 'cakes/notes' },
    { id: 'both', views: ['board'], first: 'board' },
    { id: 'two', first: 'cakes/notes' },
  ]);
  expect(notices.filter((one) => one.startsWith('glopper/pages.json'))).toEqual([
    'glopper/pages.json: Tab Both uses standalone view cakes/notes, which does not show records. Move it to a tab without data',
    'glopper/pages.json: Tab Two has no data and can only specify one view',
    'glopper/pages.json: Tab Board uses view board, which requires data. Add a data property',
    'glopper/pages.json: Tab Empty is missing data. Add data, or specify a standalone view in views',
  ]);
});

const GROUP = { format: 1, about: null, icon: null, several: false, deleted: false };
/** The file for one of its lists, and what it says. A tag group has one of its own. */
const savedIn = (list: string, saved: object): readonly [file: string, says: object] =>
  list === 'tags'
    ? ['tags/look.json', Object.assign({}, GROUP, saved)]
    : [`${list}.json`, { format: list === 'properties' ? 2 : 1, [list]: saved }];
const RAW = { id: 'raw', name: 'Raw', category: 'to-do' };
const RED = { id: 'red', name: 'Red', about: 'Like a cherry.' };
const OVEN = {
  id: 'oven',
  name: 'Oven',
  types: { asset: 'saved' },
  kind: 'choice',
  choices: [{ id: 'top', name: 'Top' }],
};
const mine = (tab: object) => [{ id: 'mine', name: 'Mine', tabs: [{ id: 'all', name: 'All', data: 'tasks', ...tab }] }];
test.each([
  ['pages', mine({ icon: 'ladle' }), 'Tab All: unknown icon ladle'],
  ['pages', mine({ views: ['shelf'] }), 'Tab All uses unknown view shelf'],
  ['pages', mine({ views: ['pies/shelf'] }), 'Tab All uses view pies/shelf, which is not available here'],
  ['pages', mine({ group: 'taste' }), 'Tab All references property taste, which is not available for these records'],
  ['pages', mine({ filter: { status: 'eaten' } }), 'Tab All uses unknown value eaten for Status'],
  ['pages', mine({ picked: { branch: ['me'] } }), 'Tab All uses me for Branch, which is not a user property'],
  ['pages', mine({ filter: { status: true } }), 'pages.0.tabs.0.filter.status: use text in quotes, a number or a list'],
  [
    'pages',
    mine({ data: 'assets' }).map((page) => Object.assign(page, { filter: { 'asset-type': 'cakes/pie' } })),
    'Page Mine uses unknown value cakes/pie for Asset type',
  ],
  ['statuses', [{ id: 'raw', name: 'Raw', category: 'cold' }], 'statuses.0.category: use to-do, in-progress, done or'],
  [
    'properties',
    [{ id: 'by', name: 'Baker', types: { task: 'saved' }, kind: 'text' }],
    'Property ID by is reserved for a built-in property',
  ],
  ['properties', [{ ...OVEN, id: 'info' }], 'Property Oven conflicts with the reserved glopper option --info'],
  ['properties', [{ ...OVEN, id: 'stage' }], 'Property ID stage is reserved for a built-in property'],
  ['properties', [{ ...OVEN, id: 'lantern-0' }], 'Property Oven: conflicts with an asset tag group ID or name'],
  ['properties', [OVEN, { ...OVEN, name: 'Stove' }], 'Duplicate property: oven'],
  [
    'properties',
    [{ ...OVEN, choices: ['Top', 'Upper'].map((name) => ({ id: 'top', name })) }],
    'Duplicate oven choice: top',
  ],
  ['statuses', [RAW, { ...RAW, name: 'Cold' }], 'Duplicate status: raw'],
  ['tags', { name: 'Look', tags: [RED, { ...RED, name: 'Ruby' }] }, 'Duplicate tag: red'],
  ['tags', { name: 'Stage', tags: [RED] }, 'Tag group look: name Stage is reserved'],
])('a mistake that somebody made in %s by hand is named with its file: %j', async (list, saved, why) => {
  const { root, asking } = bakeryWith({});
  const [file, says] = savedIn(list, saved);
  put(root, `glopper/${file}`, JSON.stringify({ ...says }));
  const { notices } = await asking.project();
  expect(notices.filter((one) => one.startsWith(`glopper/${list}`)).join('\n')).toContain(`: ${why}`);
});

test.each([
  ['mine/done', { page: 'mine', tab: 'done' }, []],
  ['menu', { page: 'work' }, ['glopper/pages.json: default_page references unknown page menu. Use work or mine']],
  [
    'mine/menu',
    { page: 'work' },
    ['glopper/pages.json: default_page references unknown tab menu on page Mine. Use all or done'],
  ],
])('a project opens at the page it names, or at its first one when %s is not there', async (named, place, wrong) => {
  const { root, asking } = bakeryWith({});
  const own = [...mine({}), ...mine({ id: 'done', name: 'Done' })];
  const [page] = mine({});
  const pages = [WORK, { ...page, tabs: own.flatMap(({ tabs }) => tabs) }];
  put(root, 'glopper/pages.json', JSON.stringify({ format: 1, default_page: named, pages }));
  const { opens, notices } = await asking.project();
  expect(opens).toEqual(place);
  expect(notices.filter((one) => one.includes('pages.json'))).toEqual(wrong);
});
