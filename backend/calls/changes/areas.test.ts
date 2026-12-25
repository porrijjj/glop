/** What happens to the assets of an area when its file is wrong, or asks for more. */
import { afterEach, expect, test } from 'vitest';
import { AREA, INSTALLED } from '#backend/cache/sample-area.ts';
import { bakery } from '#backend/calls/sample.ts';
import { areaIn } from '#backend/files/area.ts';
import { put } from '#backend/files/sample.ts';

const CAKE = 'Lantern lantern-0';
const TART = { type: 'asset', name: 'Tart', assetType: 'cake', folder: 'art/tart', by: 'ann' };
let end = () => {};
afterEach(() => {
  end();
});

/** A project on a computer whose area says something else. */
function bakeryWith(other: object) {
  const areas = [areaIn(JSON.stringify({ ...AREA, ...other }), 'cakes/area.json')];
  const made = bakery({ ...INSTALLED, areas });
  ({ end } = made);
  return made;
}

test('the assets of an area with a mistake are shown, but nobody changes them before it is corrected', async () => {
  const { asking } = bakeryWith({ icon: 'spoon' });
  const why = 'Nobody can change an asset of Cakes until this is corrected: icon: ';
  const { pages, notices } = await asking.project();
  expect(notices.join('\n')).toContain(why);
  expect(pages.map(({ id }) => id)).toContain('cakes');
  expect((await asking.show({ name: CAKE })).asset?.steps.length).toBeGreaterThan(0);
  await expect(asking.live({ name: CAKE, part: 'base', files: ['base.txt'] })).rejects.toThrow(why);
  await expect(asking.add(TART)).rejects.toThrow(why);
});

test('an area that nobody can read is named with its file', async () => {
  const { asking } = bakeryWith({ stages: 'bake' });
  const why = 'Nobody can read the area cakes, so its assets are not shown. Correct cakes/area.json: stages';
  expect((await asking.project()).notices.join('\n')).toContain(why);
  await expect(asking.add(TART)).rejects.toThrow(why);
});

test('an asset needs the fields that its area requires', async () => {
  const asset = { type: 'object', properties: { guests: { type: 'integer' } }, required: ['guests'] };
  const { asking } = bakeryWith({ data: { asset } });
  await expect(asking.add(TART)).rejects.toThrow("must have required property 'guests'");
  await expect(bakeryWith({ data: { asset: { type: 'round' } } }).asking.add(TART)).rejects.toThrow(
    'Invalid asset data schema',
  );
});

test('an icon that glop does not have is named, and what asked for it is still shown', async () => {
  const { root, asking } = bakeryWith({});
  const tabs = [{ id: 'all', name: 'All', icon: 'ladle', data: 'tasks' }];
  put(root, 'glop/pages.json', JSON.stringify({ pages: [{ id: 'mine', name: 'Mine', icon: 'spoon', tabs }] }));
  const { pages, notices } = await asking.project();
  expect(notices.filter((one) => /spoon|ladle/u.test(one))).toEqual([
    expect.stringMatching(/^Page Mine: .*spoon/u),
    expect.stringMatching(/^Tab All: .*ladle/u),
  ]);
  expect(pages).toMatchObject([{ name: 'Mine', tabs: [{ name: 'All' }] }]);
});
