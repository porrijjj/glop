import { afterAll, beforeAll, expect, test } from 'vitest';
import { hashOf } from '#backend/cache/content.ts';
import { bakery } from '#backend/calls/sample.ts';
import { newId } from '#backend/files/ids.ts';
import { look } from '#backend/files/look.ts';
import { linkOut, put, remove, rename } from '#backend/files/sample.ts';

const { root, here, asking, end } = bakery();
const CAKE = 'Lantern lantern-0';
const FOLDER = 'art/lantern-0';

beforeAll(() => {
  put(root, 'notes/photo.png', 'Brown');
});
afterAll(end);

const saved = () => [...look(root).files.keys()];
const base = { name: CAKE, part: 'base' };
/** Hands in the base with these words in it, and gives its revision. */
async function baked(words: string): Promise<string> {
  put(root, `${FOLDER}/base.txt`, words);
  const { asset } = await asking.handIn({ ...base, files: [`${FOLDER}/base.txt`], by: 'ann' });
  return asset?.steps.find(({ id }) => id === 'base.bake')?.revision ?? '';
}
const workflow = async () => {
  const { asset } = await asking.show({ name: CAKE });
  return asset?.steps.find(({ id }) => id === 'base.bake');
};

test('a part is handed in, validated and approved, and a new result takes the approval back', async () => {
  const revision = await baked('Flour');
  const judged = { ...base, revision };
  const tasted = { ...judged, validation: 'Taste', outcome: 'pass', finding: 'Sweet', evidence: ['notes/photo.png'] };
  await asking.result(tasted);
  const approved = { ...judged, verdict: 'approved', finding: 'Good', by: 'Theo', userType: 'person' };
  await asking.review(approved);
  const step = await workflow();
  expect(step).toMatchObject({ workflow: 'done', files: [{ path: `${FOLDER}/base.txt` }] });
  expect(step?.validations[0]?.results[0]?.evidence?.[0]?.path).toBe(`${FOLDER}/evidence/photo.png`);
  await asking.result({ ...judged, validation: 'taste', outcome: 'pass', finding: 'Too sweet' });
  expect((await workflow())?.workflow).toBe('in review');
});

test('a large file counts like any other once it is handed in', async () => {
  await baked('Flour '.repeat(3 << 20));
  const { asset, problems } = await asking.show({ name: CAKE });
  expect(asset?.steps.find(({ id }) => id === 'base.bake')?.workflow).toBe('in review');
  expect(problems).toEqual([]);
});

/** What lies in place of a file with these words until Git LFS downloads it. */
const pointerTo = (words: string) =>
  `version https://git-lfs.github.com/spec/v1\noid sha256:${hashOf(words)}\nsize ${words.length}\n`;

test('a file that Git LFS has not downloaded is still the one that was handed in, and nobody hands it in again', async () => {
  const revision = await baked('Rye bread');
  await asking.result({ ...base, revision, validation: 'taste', outcome: 'pass', finding: 'Sweet' });
  await asking.review({ ...base, revision, verdict: 'approved', finding: 'Good', by: 'Theo', userType: 'person' });
  const place = `${FOLDER}/base.txt`;
  const lies = async (words: string) => {
    put(root, place, words);
    await here.look('bakery');
    return workflow();
  };
  const step = await lies(pointerTo('Rye bread'));
  const before = saved();
  expect(step).toMatchObject({ workflow: 'done', revision, files: [{ state: 'not downloaded', bytes: 9 }] });
  expect(step?.files[0]).not.toHaveProperty('url');
  expect((await asking.show({ name: CAKE })).problems).toEqual([]);
  const again = asking.handIn({ ...base, files: [place], by: 'ann' });
  await expect(again).rejects.toThrow(`${place} has not been downloaded from Git LFS yet`);
  expect(saved()).toEqual(before);

  expect((await lies(pointerTo('Rye bread, but newer')))?.workflow).toBe('changed');
  const whole = await lies('Rye bread');
  expect(whole).toMatchObject({ workflow: 'done', revision });
  expect(whole?.files[0]).toHaveProperty('url');
});

test('nothing behind a link that leads out of the project is handed in or shown', async () => {
  const revision = await baked('Flour');
  const outside = linkOut(root, `${FOLDER}/out`);
  const before = saved();
  const none = `File not found: ${FOLDER}/out/secret.txt`;
  await expect(asking.handIn({ ...base, files: ['out/secret.txt'], by: 'ann' })).rejects.toThrow(none);
  const seen = { ...base, revision, validation: 'taste', outcome: 'pass', finding: 'Sweet' };
  await expect(asking.result({ ...seen, evidence: [`${FOLDER}/out/secret.txt`] })).rejects.toThrow(none);
  expect(saved()).toEqual(before);
  remove(outside);
});

test('what is said about a file stays with it until somebody says something else', async () => {
  put(root, `${FOLDER}/recipe/license.txt`, 'Free');
  const flour = { name: 'Flour', author: 'Rosa', license: { name: 'Free', copy: 'recipe/license.txt' } };
  const infoOf = async () => (await asking.file({ path: `${FOLDER}/base.txt`, name: CAKE })).file.info;
  await baked('Millet');
  const files = ['base.txt'];
  const first = { ...base, files, by: 'ann', fileInfo: { 'base.txt': { name: 'Batter', sources: [flour] } } };
  expect((await asking.handIn(first)).isNew).toBe(true);
  expect((await asking.handIn(first)).isNew).toBe(false);
  await baked('Rice');
  expect((await infoOf()).sources).toMatchObject([
    { name: 'Flour', license: { copy: `${FOLDER}/recipe/license.txt` } },
  ]);
  rename(root, `${FOLDER}/base.txt`, `${FOLDER}/batter.txt`);
  await asking.live({ ...base, files: ['batter.txt'] });
  await asking.handIn({ ...base, files: ['batter.txt'], by: 'ann' });
  const renamed = await asking.file({ path: `${FOLDER}/batter.txt`, name: CAKE });
  expect(renamed.file).toMatchObject({ name: 'Batter', info: { sources: [{ name: 'Flour' }] } });
  rename(root, `${FOLDER}/batter.txt`, `${FOLDER}/base.txt`);
  await asking.handIn({ ...base, files, by: 'ann' });
  const { comment } = await asking.comment({ name: CAKE, text: 'Too wet', on: { path: 'base.txt' }, by: 'ann' });
  expect(comment.file?.name).toBe('Batter');
  await asking.handIn({ ...first, fileInfo: { 'base.txt': { sources: 'none' } } });
  expect(await infoOf()).toMatchObject({ sources: [], unrecorded: ['tools'] });
  expect((await asking.resolve({ name: CAKE, comment: comment.id, by: 'ann' })).comment.file?.name).toBe('base.txt');
  const other = { ...first, fileInfo: { 'top.txt': { note: 'High' } } };
  await expect(asking.handIn(other)).rejects.toThrow('top.txt is not in this hand-in');
});

test('somebody takes a step, also one with files from somebody else', async () => {
  const bake = { name: CAKE, stage: 'bake' };
  const { asset, step } = await asking.assign({ ...bake, user: 'Rosa', by: 'ann' });
  expect(asset?.steps.find(({ id }) => id === step)?.maker).toMatchObject({ name: 'Rosa' });
  await asking.assign({ ...bake, user: null });
  await baked('Barley');
  const later = await asking.assign({ ...base, user: 'Rosa' });
  const taken = later.asset?.steps.find(({ id }) => id === later.step);
  expect(taken?.assignee).toMatchObject({ name: 'Rosa' });
  expect(taken?.maker).not.toMatchObject({ name: 'Rosa' });
  await expect(asking.assign({ name: 'Buy eggs lantern-0', stage: 'bake', user: 'ann' })).rejects.toThrow(
    'is not an asset',
  );
});

test('a file is live until it is handed in', async () => {
  put(root, `${FOLDER}/dough.txt`, 'Wet');
  const files = [`${FOLDER}/dough.txt`, 'base.txt'];
  await expect(asking.live({ ...base, files: ['https://site.example/a'] })).rejects.toThrow("can't hold links");
  expect((await asking.live({ ...base, files, by: 'ann' })).isNew).toBe(true);
  expect((await asking.live({ ...base, files })).isNew).toBe(false);
  await baked('Spelt');
  expect((await workflow())?.live).toMatchObject([{ path: `${FOLDER}/dough.txt` }]);
  await asking.live({ ...base, files: [] });
  expect((await workflow())?.live).toEqual([]);
});

test('a link can be live like a file, and keeps the name somebody handed it in with', async () => {
  const link = 'https://site.example/box?size=2';
  const pack = { name: CAKE, stage: 'pack', files: [link], by: 'ann' };
  const packed = async () => (await asking.show({ name: CAKE })).asset?.steps.find(({ id }) => id === 'pack');
  await asking.live(pack);
  expect(await packed()).toMatchObject({ files: [], live: [{ path: link }] });
  await asking.handIn({ ...pack, fileInfo: { [link]: { name: 'The box' } } });
  expect(await packed()).toMatchObject({ files: [{ path: link, name: 'The box' }], live: [] });
  await asking.live(pack);
  expect(await packed()).toMatchObject({ live: [{ path: link, name: 'The box' }] });
  expect((await asking.show({ name: CAKE })).problems).toEqual([]);
});

test('what was said before is saved only once', async () => {
  const revision = await baked('Rye');
  const tasted = { ...base, revision, validation: 'taste', outcome: 'pass', finding: 'Sour', id: newId() };
  expect((await asking.result(tasted)).isNew).toBe(true);
  const before = saved();
  expect((await asking.result(tasted)).isNew).toBe(false);
  expect((await asking.result({ ...tasted, id: undefined })).isNew).toBe(false);
  expect((await asking.handIn({ ...base, files: ['base.txt'], by: 'ann' })).isNew).toBe(false);
  expect(saved()).toEqual(before);
  expect((await asking.result({ ...tasted, id: undefined, by: 'Theo' })).isNew).toBe(true); // somebody else found it too
});

const finding = 'Fine';
const taste = { validation: 'taste', outcome: 'pass', finding };
const approval = { verdict: 'approved', finding, by: 'Theo', userType: 'person' };
test.each([
  ['a result about other files', 'result', { ...taste, revision: '12345678' }, 'does not match the current hand-in'],
  ['a validation of something else', 'result', { ...taste, validation: 'smell' }, 'Use Taste'],
  ['a file that is not handed in', 'result', { ...taste, file: 'top.txt' }, 'has no file top.txt. Use base.txt'],
  [
    'something to compare nothing with',
    'result',
    { ...taste, against: 'base.txt' },
    'Specify an evidence file to compare',
  ],
  ['an approval that lacks a result', 'review', approval, 'Approval not saved: needs Taste'],
  ['an approval of their own work', 'review', { ...approval, by: 'ann', userType: undefined }, 'their own work'],
  ['a reviewer nobody knows', 'review', { ...approval, userType: undefined }, 'is a person or an agent'],
  ['a reviewer who may not', 'review', { ...approval, userType: 'agent' }, 'must be by person'],
] as const)('%s is refused', async (_, call, takes, why) => {
  const revision = await baked('Oats');
  const before = saved();
  await expect(asking[call]({ ...base, revision, ...takes })).rejects.toThrow(why);
  expect(saved()).toEqual(before);
});

test('an approval needs results for the files as they are now, with the evidence they were recorded with', async () => {
  const theo = { verdict: 'approved', finding: 'Good', by: 'Theo', userType: 'person' } as const;
  const tasted = { ...base, ...taste, evidence: ['notes/tasting.txt'] };
  put(root, 'notes/tasting.txt', 'Sweet\n');
  await asking.result({ ...tasted, revision: await baked('Spelt') });
  const revision = await baked('Spelt and rye');
  const approve = () => asking.review({ ...base, revision, ...theo });
  await expect(approve()).rejects.toThrow('Approval not saved: needs Taste');

  await asking.result({ ...tasted, revision });
  put(root, `${FOLDER}/evidence/tasting.txt`, 'Sour\n');
  await expect(approve()).rejects.toThrow(/tasting\.txt does not match the recorded revision\n.*record a new result/u);
  put(root, `${FOLDER}/evidence/tasting.txt`, 'Sweet\r\n'); // as Git can leave it
  await expect(approve()).rejects.toThrow(
    /only the line endings of .*tasting\.txt changed.*restore the file from Git/u,
  );
  put(root, `${FOLDER}/evidence/tasting.txt`, 'Sweet\n');
  await approve();
  expect((await workflow())?.workflow).toBe('done');
});

test('nobody judges files that changed since, or hands in what is not there', async () => {
  const revision = await baked('Corn');
  put(root, `${FOLDER}/base.txt`, 'Burnt');
  await expect(asking.result({ ...base, revision, ...taste })).rejects.toThrow('Hand in the current files first');
  const top = { name: CAKE, part: 'top', by: 'ann' };
  await expect(asking.handIn({ ...top, files: ['gone.txt'] })).rejects.toThrow('gone.txt');
  await expect(asking.handIn({ name: CAKE, files: ['idea.txt'], by: 'ann' })).rejects.toThrow('Specify a part');
});
