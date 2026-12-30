/** Two people work on one record on two branches without knowing of each other, and Git puts both together. */
import { afterAll, expect, test } from 'vitest';
import { EXTENSION, INSTALLED, installed } from '#backend/cache/sample-extension.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import { Asking } from '#backend/calls/ask-all.ts';
import { Here } from '#backend/calls/here.ts';
import { bakery } from '#backend/calls/sample.ts';
import { THEO, Working } from '#backend/calls/sample-steps.ts';
import { copyFolder, newProject, put, remove } from '#backend/files/sample.ts';

const [bake] = EXTENSION.stages;
const [cake] = EXTENSION.types;
const [taste] = EXTENSION.validations;
/** A cake with these stages, whose reviews only look at the files of their own step. */
const withStages = (...stages: readonly string[]) => {
  const all = [
    installed({
      stages: stages.map((id) => Object.assign({}, bake, { id, name: id })),
      types: [{ ...cake, stages, optional: undefined }],
      tools: [],
      validations: [{ ...taste, stages, on: ['whole'], looks_at: 'step' }],
    }),
  ];
  return () => ({ ...INSTALLED(), ...broughtBy(all, []), extensions: all });
};
const OLDER = withStages('sketch', 'shape', 'smooth');
const NEWER = withStages('sketch', 'shape', 'smooth', 'ship');

const ends: (() => void)[] = [];
afterAll(() => {
  for (const end of ends.toReversed()) end();
});

function workOn(root: string, asking: Asking) {
  const working = new Working(asking);
  const send = (stage: string, text: string) => {
    put(root, `art/fox/${stage}.txt`, text);
    return working.send({ name: 'Fox', stage }, [`art/fox/${stage}.txt`]);
  };
  const review = async (stage: string, status = 'done') => {
    const at = { name: 'Fox', stage };
    const revision = await working.revision('Fox', stage);
    await working.taste(at, revision);
    await asking.move({ ...at, revision, status, note: 'Seen', ...THEO });
  };
  return { asking, send, review, progress: () => working.progress('Fox') };
}

function on(root: string, finds = OLDER) {
  const here = new Here([{ id: 'bakery', folder: root }], finds, root);
  ends.push(() => {
    here.close();
  });
  return workOn(root, new Asking(here, 'bakery'));
}

/** A fox whose last stage is In review, on two branches. */
async function twoBranches() {
  const { root, asking, end } = bakery(OLDER);
  ends.push(end);
  await asking.add({ type: 'asset', assetType: 'cake', name: 'Fox', folder: 'art/fox', by: 'ann' });
  const fox = workOn(root, asking);
  for (const stage of ['sketch', 'shape']) await fox.send(stage, 'First').then(() => fox.review(stage));
  await fox.send('smooth', 'First');
  const other = newProject();
  ends.push(() => {
    remove(other);
  });
  copyFolder('', root, other);
  /** Everything that happened is in files of its own, so both sides stay. */
  const merge = () => {
    for (const folder of ['glopper/work', 'art/fox']) copyFolder('', `${other}/${folder}`, `${root}/${folder}`);
  };
  return { root, other, merge };
}

test('whoever finishes a record on one branch says nothing about files that came from the other', async () => {
  const { root, other, merge } = await twoBranches();
  const newer = on(other, NEWER);
  await newer.send('sketch', 'Second');
  for (const stage of ['sketch', 'shape']) await newer.review(stage);
  const older = on(root);
  await older.review('smooth');
  expect((await older.progress())[0]).toBe('done');
  expect((await on(root, NEWER).progress())[0]).toBe('done'); // since only its extension changed
  merge();
  const done = ['shape: done', 'sketch: done', 'smooth: done'];
  expect(await on(root, NEWER).progress()).toEqual(['in progress', done[0], 'ship: to do', ...done.slice(1)]);
});

test('whoever sets Done without knowing that somebody asked for changes finishes nothing', async () => {
  const { root, other, merge } = await twoBranches();
  const asks = on(other);
  await asks.review('smooth', 'needs changes');
  await asks.asking.move({ name: 'Fox', stage: 'smooth', status: 'in progress', by: 'ann' });
  await on(root).review('smooth');
  merge();
  const merged = on(root);
  expect(await merged.progress()).toContain('smooth: in review');
  expect((await merged.asking.show({ name: 'Fox' })).problems.join('\n')).toContain('smooth: Done');
  await merged.review('smooth');
  expect(await merged.progress()).toContain('smooth: done');
});

test('whoever finishes a record with an earlier step says which files the later ones had', async () => {
  const { root, other, merge } = await twoBranches();
  await on(root).review('smooth');
  copyFolder('', root, other);
  const newer = on(other, NEWER);
  await newer.asking.move({ name: 'Fox', stage: 'sketch', status: 'in review', by: 'ann' });
  await newer.review('sketch');
  await newer.send('smooth', 'Second');
  await newer.review('smooth');
  const older = on(root);
  await older.asking.move({ name: 'Fox', stage: 'sketch', status: 'in review', by: 'ann' });
  await older.review('sketch');
  expect((await older.progress())[0]).toBe('done');
  merge();
  const done = ['shape: done', 'sketch: done', 'smooth: done'];
  expect(await on(root, NEWER).progress()).toEqual(['in progress', done[0], 'ship: to do', ...done.slice(1)]);
});

test('whoever sets Done twice without knowing that somebody asked for changes finishes nothing', async () => {
  const { root, other, merge } = await twoBranches();
  const own = on(other);
  await on(root).review('smooth', 'needs changes');
  await own.review('smooth');
  await own.send('sketch', 'Second');
  for (const stage of ['sketch', 'shape', 'smooth']) await own.review(stage);
  expect((await own.progress())[0]).toBe('done');
  merge();
  expect(await on(root).progress()).toContain('smooth: in review');
  await on(root).review('smooth');
  expect(await on(root).progress()).toContain('smooth: done');
});

test('whoever reviews once more without knowing that somebody asked for changes finishes nothing', async () => {
  const { root, other, merge } = await twoBranches();
  const own = on(other);
  await on(root).review('smooth', 'needs changes');
  await own.review('smooth');
  for (const status of ['in progress', 'in review'])
    await own.asking.move({ name: 'Fox', stage: 'smooth', status, note: 'Once more', by: 'ann' });
  await own.review('smooth');
  merge();
  expect(await on(root).progress()).toContain('smooth: in review');
  await on(root).review('smooth');
  expect(await on(root).progress()).toContain('smooth: done');
});

test('whoever sets Done after two people asked for changes on two branches has to know of both', async () => {
  const { root, other, merge } = await twoBranches();
  await on(root).review('smooth', 'needs changes');
  const own = on(other);
  await own.review('smooth', 'needs changes');
  await own.asking.move({ name: 'Fox', stage: 'smooth', status: 'in review', by: 'ann' });
  await own.review('smooth');
  merge();
  expect(await on(root).progress()).toContain('smooth: in review');
  await on(root).review('smooth');
  expect(await on(root).progress()).toContain('smooth: done');
});
