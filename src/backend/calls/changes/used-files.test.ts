/** Which files of others an asset can name, and whose they stay. */
import { afterEach, beforeEach, expect, test } from 'vitest';
import { put } from '#backend/files/sample.ts';
import { type Robots, robotsMade } from './sample-robots.ts';

let robots: Robots;
beforeEach(async () => {
  robots = await robotsMade();
});
afterEach(() => {
  robots.end();
});

test('an asset can say that its files were made from those it uses, also through another one', async () => {
  const { asking } = robots;
  await robots.arms('robot sketch', 'Ann');
  await robots.make('robot sketch', 'Round');
  await robots.approve('robot shape');
  await robots.approve('bare smooth');
  put(robots.root, 'art/walk/arms.txt', 'Rusty'); // nobody attached it, so it is none of its files
  await robots.legsFrom('arms.txt');
  await robots.stand();
  const { name } = robots.at('walk');
  expect((await asking.show({ name })).problems).toEqual([]);
  const file = 'art/walk/legs.txt';
  expect((await asking.file({ path: file, name })).file.info.sources).toMatchObject([
    { name: 'arms.txt', file: 'art/robot/arms.txt' },
    { name: 'Drawing', author: 'Ann', from: ['arms.txt'] },
  ]);
  const looks = { path: 'art/robot/arms.txt', name: 'arms.txt' };
  const revision = (await asking.show({ name })).workflow?.steps.at(-1)?.revision;
  const alike = { validation: 'taste', outcome: 'pass', finding: 'Alike', evidence: [file], against: looks.path };
  await asking.result({ ...robots.at('walk smooth'), revision, ...alike, by: 'ann' });
  const { workflow } = await asking.show({ name });
  expect(workflow?.steps.at(-1)?.validations[0]?.results).toMatchObject([{ compared: [{ reference: looks }] }]);
  await expect(robots.legsFrom('art/robot/ears.txt')).rejects.toThrow('ears.txt');
});

test('a source stays the one somebody named, whatever else has a file with the same name', async () => {
  const [ofRobot, ofBare] = [
    ['art/robot/arms.txt', 'Ann'],
    ['art/bare/arms.txt', 'Bo'],
  ];
  await robots.arms('robot sketch', 'Ann');
  await robots.legsFrom('arms.txt');
  await robots.arms('bare smooth', 'Bo');
  expect(await robots.credited()).toEqual(ofRobot);
  await expect(robots.legsFrom('arms.txt')).rejects.toThrow('Use art/robot/arms.txt or art/bare/arms.txt');
  await robots.legsFrom('art/bare/arms.txt');
  expect(await robots.credited()).toEqual(ofBare);
  await robots.legsFrom('art/robot/arms.txt');
  expect(await robots.credited()).toEqual(ofRobot);
  await robots.arms('walk smooth', 'Cleo');
  expect(await robots.credited()).toEqual(ofRobot);
  await robots.legsFrom('arms.txt');
  expect(await robots.credited()).toEqual(['art/walk/arms.txt', 'Cleo']);
});

test('a source stays right when what the asset uses stops using the one it is from', async () => {
  await robots.arms('robot sketch', 'Ann');
  await robots.legsFrom('arms.txt');
  await robots.use('walk', { sketch: [], shape: [] });
  await robots.use('bare', { sketch: [], shape: [] });
  await robots.stand();
  expect((await robots.asking.show({ name: robots.at('walk').name })).problems).toEqual([]);
  expect(await robots.credited()).toEqual(['art/robot/arms.txt', 'Ann']);
  await expect(robots.legsFrom('art/robot/arms.txt')).rejects.toThrow('arms.txt');
});
