import { afterAll, beforeAll, expect, test } from 'vitest';
import { isInMemory } from '#backend/files/sample-files.ts';
import { hashOf } from '#backend/rules/hash.ts';
import { bakery } from '#backend/calls/sample.ts';
import { THEO, Working } from '#backend/calls/sample-steps.ts';
import { newId } from '#backend/files/ids.ts';
import { linkOut, lookAtOnce, put, remove, rename } from '#backend/files/sample.ts';

const { root, here, asking, end } = bakery();
const CAKE = 'Lantern lantern-0';
const FOLDER = 'art/lantern-0';
const FILE = `${FOLDER}/base.txt`;
const base = { name: CAKE, part: 'base' };
const working = new Working(asking);

beforeAll(async () => {
  put(root, 'notes/photo.png', 'Brown');
  await asking.add({ type: 'user', name: 'Baker', userType: 'agent', properties: { guides: 'Bake cakes' } });
});
afterAll(end);

const saved = () => [...lookAtOnce(root).files.keys()];
/** Asks for a review of the base with these words in it, and gives its revision. */
const baked = (words: string) => {
  put(root, FILE, words);
  return working.send(base, [FILE]);
};
const stepNow = () => working.step(CAKE, 'base.bake');

test('a part gets its files, is validated and is done', async () => {
  const revision = await baked('Flour');
  const tasted = { ...base, revision, validation: 'Taste', outcome: 'pass', finding: 'Sweet' } as const;
  await asking.result({ ...tasted, evidence: ['notes/photo.png'] });
  await working.review(base, revision);
  const step = await stepNow();
  expect(step).toMatchObject({ workflowProgress: 'done', files: [{ path: FILE }] });
  expect(step?.validations[0]?.results[0]?.evidence?.[0]?.path).toBe(`${FOLDER}/evidence/photo.png`);
});

test('files come and go without a change of the status, but never while somebody reviews them', async () => {
  const own = { ...base, by: 'ann' };
  await baked('Rice');
  put(root, `${FOLDER}/dough.txt`, 'Wet');
  const dough = { ...own, files: [`${FOLDER}/dough.txt`] };
  await expect(asking.attach(dough)).rejects.toThrow('is In review, so its files');
  await expect(asking.detach({ ...own, files: ['base.txt'] })).rejects.toThrow('is In review, so its files');

  await asking.move({ ...own, status: 'to do' });
  expect((await asking.attach(dough)).isNew).toBe(true);
  expect((await asking.attach(dough)).isNew).toBe(false);
  const both = [{ path: FILE }, { path: dough.files[0] }];
  expect(await stepNow()).toMatchObject({ workflowProgress: 'to do', files: both });
  await expect(asking.attach({ ...own, files: ['https://site.example/a'] })).rejects.toThrow("can't hold links");
  expect((await asking.detach({ ...own, files: ['dough.txt'] })).removed).toEqual(dough.files);
  await expect(asking.detach({ ...own, files: ['dough.txt'] })).rejects.toThrow('has no file dough.txt. Use base.txt');
  expect((await stepNow())?.files).toHaveLength(1);
});

test('files that are In review and change anyway need another review', async () => {
  const revision = await baked('Millet');
  await working.taste(base, revision);
  put(root, FILE, 'Burnt');
  await here.look('bakery');
  expect(await stepNow()).toMatchObject({
    workflowProgress: 'in review',
    edited: { changed: [{ path: FILE, became: 'changed' }], results: [{ validation: 'taste' }] },
  });
  await expect(working.taste(base, revision)).rejects.toThrow('Look at the current files first');
  const now = await working.revision(CAKE, 'base.bake');
  await expect(working.review(base, now)).rejects.toThrow(
    '- Files changed since it was set to In review\n- Needs Taste',
  );
  await asking.move({ ...base, status: 'in review', by: 'ann' });
  await working.taste(base, now);
  await working.review(base, now);
  expect((await stepNow())?.workflowProgress).toBe('done');
});

test('a large file counts like any other', async () => {
  await baked('Flour '.repeat(3 << 20));
  expect(await stepNow()).toMatchObject({ workflowProgress: 'in review' });
  expect(await stepNow()).not.toHaveProperty('edited');
  expect((await asking.show({ name: CAKE })).problems).toEqual([]);
});

/** What lies in place of a file with these words until Git LFS downloads it. */
const pointerTo = (words: string) =>
  `version https://git-lfs.github.com/spec/v1\noid sha256:${hashOf(words)}\nsize ${words.length}\n`;

test('a file that Git LFS has not downloaded is still the same one, and nobody saves anything about it', async () => {
  const revision = await baked('Rye bread');
  await working.taste(base, revision);
  await working.review(base, revision);
  const lies = async (words: string) => {
    put(root, FILE, words);
    await here.look('bakery');
    return stepNow();
  };
  const step = await lies(pointerTo('Rye bread'));
  const before = saved();
  expect(step).toMatchObject({ workflowProgress: 'done', revision, files: [{ state: 'not downloaded', bytes: 9 }] });
  expect(step?.files[0]).not.toHaveProperty('url');
  expect((await asking.show({ name: CAKE })).problems).toEqual([]);
  const again = asking.attach({ ...base, stage: 'bake', files: [FILE], by: 'Theo' });
  await expect(again).rejects.toThrow(`${FILE} has not been downloaded from Git LFS yet`);
  expect(saved()).toEqual(before);

  expect((await lies(pointerTo('Rye bread, but newer')))?.workflowProgress).toBe('changed');
  const whole = await lies('Rye bread');
  expect(whole).toMatchObject({ workflowProgress: 'done', revision });
  expect(whole?.files[0]).toHaveProperty('url');
});

test.skipIf(isInMemory)('nothing behind a link that leads out of the project is attached or shown', async () => {
  const revision = await baked('Flour');
  const outside = linkOut(root, `${FOLDER}/out`);
  const before = saved();
  const none = `File not found: ${FOLDER}/out/secret.txt`;
  const top = { name: CAKE, part: 'top', by: 'ann' };
  await expect(asking.attach({ ...top, files: ['out/secret.txt'] })).rejects.toThrow(none);
  const seen = { ...base, revision, validation: 'taste', outcome: 'pass', finding: 'Sweet' } as const;
  await expect(asking.result({ ...seen, evidence: [`${FOLDER}/out/secret.txt`] })).rejects.toThrow(none);
  expect(saved()).toEqual(before);
  remove(outside);
});

test('what is said about a file stays with it until somebody says something else', async () => {
  put(root, `${FOLDER}/recipe/license.txt`, 'Free');
  const flour = { name: 'Flour', author: 'Rosa', license: { name: 'Free', copy: 'recipe/license.txt' } };
  const infoOf = async () => (await asking.file({ path: FILE, name: CAKE })).file.info;
  const own = { ...base, by: 'ann' };
  await asking.move({ ...own, status: 'in progress' });
  const first = { ...own, files: ['base.txt'], fileInfo: { 'base.txt': { name: 'Batter', sources: [flour] } } };
  expect((await asking.attach(first)).isNew).toBe(true);
  expect((await asking.attach(first)).isNew).toBe(false);
  await baked('Rice');
  expect((await infoOf()).sources).toMatchObject([
    { name: 'Flour', license: { copy: `${FOLDER}/recipe/license.txt` } },
  ]);
  await asking.move({ ...own, status: 'in progress' });
  rename(root, FILE, `${FOLDER}/batter.txt`);
  await asking.attach({ ...own, files: ['batter.txt'] });
  const renamed = await asking.file({ path: `${FOLDER}/batter.txt`, name: CAKE });
  expect(renamed.file).toMatchObject({ name: 'Batter', info: { sources: [{ name: 'Flour' }] } });
  await asking.detach({ ...own, files: ['base.txt'] });
  rename(root, `${FOLDER}/batter.txt`, FILE);
  await asking.attach({ ...own, files: ['base.txt'] });
  await asking.detach({ ...own, files: ['batter.txt'] });
  const { comment } = await asking.comment({ name: CAKE, text: 'Too wet', on: { path: 'base.txt' }, by: 'ann' });
  expect(comment.file?.name).toBe('Batter');
  await asking.attach({ ...first, fileInfo: { 'base.txt': { sources: 'none' } } });
  expect(await infoOf()).toMatchObject({ sources: [], unrecorded: ['tools'] });
  expect((await asking.resolve({ name: CAKE, comment: comment.id, by: 'ann' })).comment.file?.name).toBe('base.txt');
  const other = { ...first, fileInfo: { 'top.txt': { note: 'High' } } };
  await expect(asking.attach(other)).rejects.toThrow('top.txt is not one of the files you attach');
});

test('somebody takes a step, also one with files from somebody else', async () => {
  const bake = { name: CAKE, stage: 'bake' };
  await asking.assign({ ...bake, user: 'Rosa', by: 'ann' });
  expect((await working.step(CAKE, 'bake'))?.assignee).toMatchObject({ name: 'Rosa' });
  await asking.assign({ ...bake, user: null });
  await baked('Barley');
  await asking.assign({ ...base, user: 'Rosa' });
  const taken = await stepNow();
  expect(taken?.assignee).toMatchObject({ name: 'Rosa' });
  expect(taken?.makers).not.toContainEqual(expect.objectContaining({ name: 'Rosa' }));
  await expect(asking.assign({ name: 'Buy eggs lantern-0', stage: 'bake', user: 'ann' })).rejects.toThrow(
    'has no stages',
  );
});

test('a link is a file too, and keeps the name that somebody gave it', async () => {
  const link = 'https://site.example/box?size=2';
  const pack = { name: CAKE, stage: 'pack', files: [link], by: 'ann' };
  await asking.attach({ ...pack, fileInfo: { [link]: { name: 'The box' } } });
  expect((await working.step(CAKE, 'pack'))?.files).toMatchObject([{ path: link, name: 'The box' }]);
  expect((await asking.show({ name: CAKE })).problems).toEqual([]);
});

test('what was said before is saved only once', async () => {
  const revision = await baked('Rye');
  const tasted = { ...base, revision, validation: 'taste', outcome: 'pass', finding: 'Sour', id: newId() } as const;
  expect((await asking.result(tasted)).isNew).toBe(true);
  const asked = { ...base, status: 'in review', by: 'ann' };
  const reviewed = { ...base, stage: 'bake', revision, status: 'done', ...THEO, id: newId() };
  const before = saved();
  expect((await asking.result(tasted)).isNew).toBe(false);
  expect((await asking.result({ ...tasted, id: undefined })).isNew).toBe(false);
  await asking.move(asked);
  expect(saved()).toEqual(before);
  await expect(asking.move({ ...asked, note: 'Again' })).rejects.toThrow('is already In review');
  await asking.move(reviewed);
  const after = saved();
  await asking.move(reviewed);
  await asking.move({ ...reviewed, id: undefined });
  expect(saved()).toEqual(after);
  expect((await asking.result({ ...tasted, id: undefined, by: 'Theo' })).isNew).toBe(true); // somebody else found it too
});

const note = 'Fine';
const taste = { validation: 'taste', outcome: 'pass', finding: note } as const;
const done = { status: 'done', note, ...THEO };
test.each([
  ['a result about other files', 'result', { ...taste, revision: '12345678' }, 'is not the current one'],
  ['a validation of something else', 'result', { ...taste, validation: 'smell' }, 'Use Taste'],
  ['a file that it does not have', 'result', { ...taste, file: 'top.txt' }, 'has no file top.txt. Use base.txt'],
  [
    'something to compare nothing with',
    'result',
    { ...taste, against: 'base.txt' },
    'Specify an evidence file to compare',
  ],
  ['a missing result', 'move', done, '- Needs Taste'],
  ['a review of their own work', 'move', { ...done, by: 'ann' }, 'their own work'],
  ['a reviewer who may not', 'move', { ...done, by: 'Baker' }, 'Needs a review by person'],
  ['Needs changes without a word', 'move', { ...done, status: 'needs changes', note: undefined }, 'Include a note'],
  ['a review from who asks for one', 'move', { status: 'in review', by: 'ann' }, 'Only a stage review accepts --rev'],
] as const)('%s is refused', async (_, call, takes, why) => {
  const revision = await baked('Oats');
  await asking.move({ ...base, status: 'in progress', by: 'ann' });
  await asking.move({ ...base, status: 'in review', by: 'ann' });
  const before = saved();
  await expect(asking[call]({ ...base, revision, ...takes })).rejects.toThrow(why);
  expect(saved()).toEqual(before);
});

test('what is in the way of Done is said all at once', async () => {
  const revision = await baked('Oat flakes');
  await asking.move({ ...base, status: 'in progress', by: 'ann' });
  const own = { ...base, revision, status: 'done', by: 'ann' };
  await expect(asking.move(own)).rejects.toThrow(
    /^Cannot set base, bake to Done:\n- It is In progress\. Set it to In review first\n- .*own work.*\n- Needs Taste$/u,
  );
});

test('Done needs results for the files as they are now, with the evidence they were recorded with', async () => {
  const tasted = { ...base, ...taste, evidence: ['notes/tasting.txt'] };
  put(root, 'notes/tasting.txt', 'Sweet\n');
  await asking.result({ ...tasted, revision: await baked('Spelt') });
  const revision = await baked('Spelt and rye');
  const finish = () => working.review(base, revision);
  await expect(finish()).rejects.toThrow('- Needs Taste');

  await asking.result({ ...tasted, revision });
  put(root, `${FOLDER}/evidence/tasting.txt`, 'Sour\n');
  await expect(finish()).rejects.toThrow(/tasting\.txt does not match the recorded revision\n.*record a new result/u);
  put(root, `${FOLDER}/evidence/tasting.txt`, 'Sweet\r\n'); // as Git can leave it
  await expect(asking.move({ ...base, ...done })).rejects.toThrow('Specify which revision');
  await finish();
  expect((await stepNow())?.workflowProgress).toBe('done');
});

test('nobody attaches what is not there, or anything to the whole while it waits', async () => {
  const top = { name: CAKE, part: 'top', by: 'ann' };
  await expect(asking.attach({ ...top, files: ['gone.txt'] })).rejects.toThrow('gone.txt');
  await expect(asking.attach({ name: CAKE, files: ['idea.txt'], by: 'ann' })).rejects.toThrow('Specify a part');
});
