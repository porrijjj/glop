/** What happens to the assets of an area when its file is wrong, or asks for more. */
import { afterEach, expect, test } from 'vitest';
import { EXTENSION, INSTALLED, installed } from '#backend/cache/sample-area.ts';
import { bakery } from '#backend/calls/sample.ts';
import { put } from '#backend/files/sample.ts';

const CAKE = 'Lantern lantern-0';
const TART = { type: 'asset', name: 'Tart', assetType: 'cake', folder: 'art/tart', by: 'ann' };
let end = () => {};
afterEach(() => {
  end();
});

/** A project on a computer whose area says something else, or its extension. */
function bakeryWith(other: object, besides: object = {}) {
  const extensions = [installed({ area: { ...EXTENSION.area, ...other }, ...besides })];
  const made = bakery(() => ({ ...INSTALLED(), extensions }));
  ({ end } = made);
  return made;
}

test.each([
  [{ icon: 'spoon' }, 'area.icon: '],
  [{ tools: [{ ...EXTENSION.area?.tools[0], run: ['oven'] }] }, 'programs: there is no oven'],
])(
  'the assets of an area with a mistake are shown, but nobody changes them before it is corrected: %j',
  async (other, wrong) => {
    const { asking } = bakeryWith(other);
    const why = `Nobody can change an asset of Cakes until this is corrected: ${wrong}`;
    const { pages, notices } = await asking.project();
    expect(notices.join('\n')).toContain(why);
    expect(pages.map(({ id }) => id)).toContain('cakes');
    expect((await asking.show({ name: CAKE })).asset?.steps.length).toBeGreaterThan(0);
    await expect(asking.live({ name: CAKE, part: 'base', files: ['base.txt'] })).rejects.toThrow(why);
    await expect(asking.add(TART)).rejects.toThrow(why);
  },
);

test.each([
  [{ area: { stages: 'bake' } }, 'Nobody can read the extension cakes. Correct /made-up/cakes/extension.json: area.'],
  [{ needs: [{ id: 'glop', version: '900.0.0' }], area: 'new' }, 'Cakes needs glop 900.0.0 or newer, and this is '],
  [{ needs: [{ id: 'pies', version: '1.0.0' }] }, 'needs.0.id: an extension can only need glop'],
])('without an extension that works, its assets stay, and nobody changes them: %j', async (besides, why) => {
  const { asking } = bakeryWith({}, besides);
  const { notices, extensions } = await asking.project();
  expect(notices.join('\n')).toContain(why);
  expect(extensions).toMatchObject([{ id: 'cakes', problems: [expect.stringContaining(why)] }]);
  expect((await asking.find({ tab: 'cakes/assets' })).count).toBeGreaterThan(0);
  const { row, files } = await asking.show({ name: CAKE });
  expect(row).toMatchObject({ status: 'invalid', properties: { area: ['cakes'], 'asset-type': ['cake'] } });
  expect(files?.length).toBeGreaterThan(0);
  await expect(asking.comment({ name: CAKE, text: 'Hi.', by: 'ann' })).rejects.toThrow(why);
  await expect(asking.add(TART)).rejects.toThrow(why);
});

test('an asset needs the fields that its area requires', async () => {
  const asset = { type: 'object', properties: { guests: { type: 'integer' } }, required: ['guests'] };
  const { asking } = bakeryWith({ data: { asset } });
  await expect(asking.add(TART)).rejects.toThrow("must have required property 'guests'");
});

const cake = { type: 'object', properties: { above: { $ref: '#/$defs/cake' } } };
test.each([
  [{ type: 'round' }, 'schema is invalid'],
  [{ $ref: '#' }, 'there is no #'],
  [{ $dynamicRef: '#' }, 'glop has no $dynamicRef'],
  [{ ...cake, $defs: { cake } }, '#/$defs/cake leads back to itself'],
  [{ properties: { note: { type: 'string', pattern: '^(a+)+$' } } }, 'glop has no pattern'],
])('an area whose fields nobody could check is named before it has an asset: %j', async (asset, why) => {
  const { asking } = bakeryWith({ data: { asset } });
  expect((await asking.project()).notices.join('\n')).toContain(`Invalid asset data schema: ${why}`);
  await expect(asking.add(TART)).rejects.toThrow(why);
});

test('an icon that glop does not have is named, and what asked for it is still shown', async () => {
  const { root, asking } = bakeryWith({});
  const tabs = [{ id: 'all', name: 'All', icon: 'ladle', data: 'tasks', group: 'status', sort: 'name' }];
  put(root, 'glop/pages.json', JSON.stringify({ pages: [{ id: 'mine', name: 'Mine', icon: 'spoon', tabs }] }));
  const { pages, notices } = await asking.project();
  expect(notices.filter((one) => one.startsWith('glop/pages.json'))).toEqual([
    expect.stringMatching(/Page Mine: .*spoon/u),
    expect.stringMatching(/Tab All: .*ladle/u),
  ]);
  expect(pages).toMatchObject([{ name: 'Mine', tabs: [{ name: 'All' }] }]);
});

const mine = (tab: object) => [{ id: 'mine', name: 'Mine', tabs: [{ id: 'all', name: 'All', data: 'tasks', ...tab }] }];
test.each([
  ['pages', mine({ icon: 'ladle' }), 'Tab All: there is no icon ladle'],
  ['pages', mine({ views: ['shelf'] }), 'Tab All has the view shelf'],
  ['pages', mine({ group: 'taste' }), 'Tab All names taste'],
  ['pages', mine({ filter: { status: 'eaten' } }), 'Tab All names eaten'],
  ['pages', mine({ filter: { status: true } }), 'pages.0.tabs.0.filter.status: use text in quotes, a number or a list'],
  ['pages', ['menu'], 'There is no page menu'],
  ['statuses', [{ id: 'raw', name: 'Raw', category: 'cold' }], 'statuses.0.category: use to-do, in-progress, done or'],
  ['properties', [{ id: 'by', name: 'Baker', kind: 'text' }], 'Property Baker needs another name'],
])('a mistake that somebody made in %s by hand is named with its file: %j', async (file, saved, why) => {
  const { root, asking } = bakeryWith({});
  put(root, `glop/${file}.json`, JSON.stringify({ [file]: saved }));
  expect((await asking.project()).notices).toContainEqual(expect.stringContaining(`glop/${file}.json: ${why}`));
});
