import { afterAll, expect, test, vi } from 'vitest';
import { bakery } from '#backend/calls/sample.ts';
import { look } from '#backend/files/look.ts';
import { copyFolder, put, rename } from '#backend/files/sample.ts';

const { root, here, asking, end } = bakery();
afterAll(end);

const CAKE = 'Lantern lantern-0';
const stepsOf = async (name: string) =>
  (await asking.show({ name })).workflow?.steps
    .map(({ id, workflowProgress }) => `${id}: ${String(workflowProgress)}`)
    .toSorted();

/** Hands in a file for a step and has it approved. */
async function finish(step: { readonly part?: string }, file: string, fileInfo = {}): Promise<void> {
  const own = { name: CAKE, stage: 'bake', ...step };
  const { workflow, step: id } = await asking.handIn({ ...own, files: [file], note: 'Warm', by: 'ann', fileInfo });
  const judged = { ...own, revision: workflow?.steps.find((one) => one.id === id)?.revision };
  if (step.part !== undefined)
    await asking.result({ ...judged, validation: 'taste', outcome: 'pass', finding: 'Sweet', evidence: ['photo.png'] });
  await asking.review({ ...judged, verdict: 'approved', finding: 'Good', by: 'Theo', userType: 'person' });
}

const HOUR = 3_600_000;
const fork = { name: CAKE, stage: 'pack', folder: 'art/round' };

test('a fork keeps what is done, and nothing in it changes the original', async () => {
  put(root, 'photo.png', 'Brown');
  // Made on a computer whose clock is fast, so all of it seems to be later than the fork
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + HOUR);
  await finish({ part: 'base' }, 'base.txt');
  await expect(asking.fork(fork)).rejects.toThrow('top, bake is to do. Finish it before forking after it');
  await finish({ part: 'top' }, 'top.txt');
  await finish({}, 'idea.txt');
  // Two approvals together, each for a result of its own
  const top = (await asking.show({ name: CAKE })).workflow?.steps.find(({ id }) => id === 'top.bake');
  const judged = { name: CAKE, stage: 'bake', part: 'top', revision: top?.revision };
  for (const outcome of ['fail', 'pass'])
    await asking.result({ ...judged, validation: 'taste', where: 'crust', outcome, finding: 'Tried' });
  await asking.review({ ...judged, verdict: 'approved', finding: 'Crisp', by: 'Theo', userType: 'person' });
  clock.mockRestore();
  const before = await stepsOf(CAKE);
  await asking.fork({ ...fork, by: 'ann' });
  const done = ['bake: done', 'base.bake: done', 'pack: to do', 'top.bake: done'];
  expect(await stepsOf('round')).toEqual(done);
  const { problems, row } = await asking.show({ name: 'round' });
  expect(problems).toEqual([]);
  expect((await asking.find({ tab: `${row.id}/activity` })).count).toBe(1);
  put(root, 'art/round/base.txt', 'Burnt');
  await here.look('bakery');
  expect(await stepsOf('round')).not.toEqual(done);
  expect(await stepsOf(CAKE)).toEqual(before);
});

test('a fork, and a fork of that, credits everyone the original does, also for files it never had', async () => {
  const flour = { name: 'Flour', author: 'Mia', license: { name: 'CC0-1.0', copy: 'flour.md' } };
  put(root, 'art/lantern-0/flour.md', 'Free');
  put(root, 'art/lantern-0/base.txt', 'Wheat');
  await finish({ part: 'base' }, 'base.txt', { 'base.txt': { sources: [flour] } });
  await finish({}, 'idea.txt', { 'idea.txt': { sources: [{ file: 'base.txt' }] } });
  put(root, 'art/lantern-0/base.txt', 'Rye');
  await finish({ part: 'base' }, 'base.txt', { 'base.txt': { sources: [{ name: 'Water', author: 'Tom' }] } });
  await finish({}, 'idea.txt');
  await asking.fork({ ...fork, folder: 'art/square' });
  await here.look('bakery');
  await asking.fork({ ...fork, name: 'square', folder: 'art/oval' });
  await here.look('bakery');
  const creditsIn = async (name: string, folder: string) => {
    const { file } = await asking.file({ name, path: `${folder}/idea.txt` });
    return JSON.stringify(file.info.sources).replaceAll(`${folder}/`, '');
  };
  const credits = await creditsIn(CAKE, 'art/lantern-0');
  expect(credits).toContain('Mia');
  expect(credits).not.toContain('Tom');
  expect([await creditsIn('square', 'art/square'), await creditsIn('oval', 'art/oval')]).toEqual([credits, credits]);
  put(root, 'art/lantern-0/new/base.txt', 'Oat');
  await finish({ part: 'base' }, 'new/base.txt');
  await finish({}, 'idea.txt');
  await asking.fork({ ...fork, folder: 'art/flat' });
  await here.look('bakery');
  expect(await creditsIn('flat', 'art/flat')).toBe(credits.replace('changed', 'missing'));
  expect((await asking.show({ name: 'flat' })).problems).toEqual([]);
});

test.each([
  ['into a folder that is there', { folder: 'notes' }, 'already exists'],
  ['into the original', { folder: 'art/lantern-0/round' }, 'overlaps with another asset folder'],
])('nobody forks %s', async (_, takes, why) => {
  put(root, 'notes/a.txt', 'Hot');
  const before = [...look(root).files.keys()];
  await expect(asking.fork({ ...fork, ...takes })).rejects.toThrow(why);
  expect([...look(root).files.keys()]).toEqual(before);
});

test('a copied folder becomes an asset of its own, with everything that happened', async () => {
  const before = await stepsOf(CAKE);
  await expect(asking.newId({ folder: 'art/lantern-0' })).rejects.toThrow('does not appear to be a copy');
  copyFolder(root, 'art/lantern-0', 'art/copy');
  await here.look('bakery');
  expect((await asking.show({ name: CAKE })).problems.join('\n')).toContain('glopper new-id');
  await asking.newId({ folder: 'art/copy' });
  await asking.live({ name: 'copy', stage: 'pack', files: ['idea.txt'] });
  expect(await stepsOf('copy')).toEqual(before?.map((step) => step.replace('pack: to do', 'pack: in progress')));
  expect(await stepsOf(CAKE)).toEqual(before);
  expect((await asking.show({ name: CAKE })).problems).toEqual([]);
  rename(root, 'art/copy', 'art/lantern-0/copy');
  await here.look('bakery');
  expect((await asking.project()).notices).toContain(
    'art/lantern-0/copy: nested inside another asset folder (art/lantern-0). Move one of the assets out',
  );
});
