import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { isInMemory } from '#backend/files/sample-files.ts';
import { RandomProject } from '#backend/cache/sample.ts';
import { newId } from '#backend/files/ids.ts';
import * as places from '#backend/files/places.ts';
import { ANN, linkOut, lookAtOnce, put, putUsers, remove } from '#backend/files/sample.ts';
import { Asking } from '#backend/calls/ask-all.ts';
import { Here } from '#backend/calls/here.ts';
import { eventsIn, INSTALLED } from '#backend/calls/sample.ts';
import type { Question } from '#calls/shapes/activity.ts';

// Always noon, so that an hour later is the same day at any time this runs
vi.useFakeTimers({ toFake: ['Date'], now: new Date().setHours(12, 0, 0, 0) });

const { root } = new RandomProject(1);
putUsers(root, 'Theo');
const here = new Here([{ id: 'bakery', folder: root }], INSTALLED, root);
const asking = new Asking(here, 'bakery');
beforeAll(() => {
  put(root, 'notes/oven.txt', 'Hot');
  put(root, '.git/config', 'url = 1');
});
afterAll(() => {
  vi.useRealTimers();
  here.close();
  remove(root);
});

const LANTERN = 'Lantern lantern-0';
const EGGS = 'Buy eggs lantern-0';
const idOf = async (name: string) => (await asking.show({ name })).row.id;
const saved = () => [...lookAtOnce(root).files.keys()];
const byAnn = { by: 'ann', info: { 'agent-harness': 'Oven' } };

test('a comment is saved, answered, resolved and opened again', async () => {
  const { comment } = await asking.comment({ name: EGGS, text: 'How many?', ...byAnn });
  const one = { name: EGGS, comment: comment.id };
  const theo = await idOf('Theo');
  await asking.reply({ ...one, text: 'Six', by: theo });
  const resolved = await asking.resolve({ ...one, ...byAnn });
  const files = saved().length;
  expect(await asking.resolve({ ...one, ...byAnn })).toMatchObject({ isNew: false });
  await expect(asking.resolve({ ...one, text: 'Six it is', ...byAnn })).rejects.toThrow('already resolved');
  expect(saved()).toHaveLength(files);
  await expect(asking.reply({ ...one, text: 'Ten', by: 'Theo' })).rejects.toThrow('Reopen it first');
  const { comment: now } = await asking.reopen({ ...one, text: 'Or ten?', ...byAnn });
  expect(comment).toMatchObject({
    text: 'How many?',
    who: { user: ANN, info: { 'agent-harness': 'Oven' } },
    resolved: false,
  });
  expect(resolved.comment.resolved).toBe(true);
  expect(now).toMatchObject({
    resolved: false,
    replies: [{ text: 'Six', who: { user: theo } }, { resolved: true }, { resolved: false, text: 'Or ten?' }],
  });
});

test('only what an agent sent for a person says what sent it', async () => {
  await asking.add({ type: 'user', name: 'Baker', userType: 'agent', properties: { guides: 'Bake cakes' } });
  const noteOf = async (who: { by: string; info?: Record<string, string> }) =>
    (await asking.comment({ name: EGGS, text: 'How many?', ...who })).comment.who?.note;
  expect(await noteOf(byAnn)).toBe('Sent by Oven');
  expect(await noteOf({ by: 'ann' })).toBeUndefined();
  expect(await noteOf({ ...byAnn, by: 'Baker' })).toBeUndefined();
});

test('whoever wrote something can edit and delete it, and nobody else can', async () => {
  const { comment } = await asking.comment({ name: EGGS, text: 'Duck eggs', files: ['notes/oven.txt'], ...byAnn });
  const one = { name: EGGS, comment: comment.id };
  const { comment: answered } = await asking.reply({ ...one, text: 'Hen eggs', by: 'Theo' });
  const theirs = { name: EGGS, comment: String(answered.replies[0]?.id), ...byAnn };
  await asking.resolve({ ...one, ...byAnn });
  const before = saved();
  await expect(asking.editComment({ ...theirs, text: 'Mine' })).rejects.toThrow('belongs to another user');
  await expect(asking.deleteComment(theirs)).rejects.toThrow('belongs to another user');
  expect(saved()).toEqual(before);
  const { comment: edited } = await asking.editComment({ ...one, text: 'Goose eggs', ...byAnn });
  expect(edited).toMatchObject({ text: 'Goose eggs', edited: true, files: comment.files, resolved: true });
  const { comment: now } = await asking.deleteComment({ ...theirs, by: 'Theo' });
  expect(now.replies).toMatchObject([{ deleted: true }, { resolved: true }]);
});

test('nothing gives the words or the files of a deleted comment any more', async () => {
  const words = 'Marzipan pigs';
  /** The open comments of the asset, and those on each of its files. */
  const open = async () => {
    const { workflow, row } = await asking.show({ name: LANTERN });
    const files = workflow?.steps.map((step) => step.files.map(({ comments }) => comments));
    return [Object.entries(row.properties).filter(([id]) => id === 'comments'), files];
  };
  const before = await open();
  const { comment: shown } = await asking.comment({ name: EGGS, text: words, files: ['notes/oven.txt'], ...byAnn });
  const { comment: pinned } = await asking.comment({ name: LANTERN, text: 'Dark', on: { path: 'base.txt' }, ...byAnn });
  expect(await open()).not.toEqual(before);
  await asking.editComment({ name: LANTERN, comment: pinned.id, text: words, ...byAnn });
  await asking.deleteComment({ name: LANTERN, comment: pinned.id, ...byAnn });
  await asking.deleteComment({ name: EGGS, comment: shown.id, ...byAnn });
  expect(await open()).toEqual(before);
  await expect(asking.reply({ name: EGGS, comment: shown.id, text: 'So?', ...byAnn })).rejects.toThrow('was deleted');

  const from = asking.answers.length;
  expect(await asking.find({ tab: 'work/activity', view: 'timeline', words })).toMatchObject({ count: 0 });
  await asking.everything();
  const said = JSON.stringify(asking.answers.slice(from));
  expect(said).toContain('"deleted":true');
  expect(said).not.toContain(words);
  expect(said).not.toContain(String(shown.files?.[0]?.path));
});

test('what happened last counts, also after a clock that was an hour fast', async () => {
  const { comment } = await asking.comment({ name: EGGS, text: 'Fresh?', ...byAnn });
  const { path } = await asking.show({ name: EGGS });
  const early = places.eventAt(String(path), new Date(Date.now() + 3_600_000), newId());
  put(root, early, JSON.stringify({ format: 3, what: 'commented', answers: comment.id, resolved: true }));
  const { comment: now } = await asking.reopen({ name: EGGS, comment: comment.id, ...byAnn });
  expect([now.resolved, now.replies.map((one) => one.resolved)]).toEqual([false, [true, false]]);
  expect(Date.now() - Date.parse(String(now.replies[1]?.at))).toBeLessThan(60_000); // it still says when it really was
  const { lines } = await asking.find({ tab: 'work/activity', view: 'timeline', words: 'comment' });
  expect(lines.slice(0, 2)).toMatchObject(
    ['Reopened comment', 'Resolved comment'].map((says) => ({ event: { says } })),
  );
});

test('a comment sent twice is saved once, and nobody can use its ID for something else', async () => {
  const sent = { name: EGGS, id: newId(), text: 'Brown ones', files: ['notes/oven.txt'], ...byAnn };
  const first = await asking.comment(sent);
  expect(await asking.comment(sent)).toMatchObject({ comment: first.comment });
  const others = [{ text: 'White ones' }, { files: ['notes/oven.txt', 'https://a.example/b'] }, { files: undefined }];
  for (const other of others) await expect(asking.comment({ ...sent, ...other })).rejects.toThrow('is already in use');
});

/** How a question stands, and what each of these users has chosen. */
const stands = ({ question }: { question?: Question }) => [
  question?.stands,
  question?.missing,
  question?.options.map(({ by }) => by),
  question?.other,
];

test('a question waits until everyone it is for has chosen an option, whatever others choose or reply', async () => {
  await asking.add({ type: 'user', name: 'Mia', userType: 'person' });
  const mia = await idOf('Mia');
  const asked = { options: ['👍 lgtm', 'Too sweet'], for: ['Ann', 'Mia'] } as const;
  const { comment } = await asking.comment({ name: EGGS, text: 'Ship it?', ...asked, by: 'Baker' });
  const one = { name: EGGS, comment: comment.id };
  const answer = async (by: string, option: string, text?: string) =>
    (await asking.answer({ ...one, option, by, text })).comment;
  expect(stands(comment)).toEqual(['awaiting', [ANN, mia], [[], []], []]);
  const { comment: replied, said: isNew } = await asking.reply({ ...one, text: '👍 lgtm', by: 'Ann' });
  expect(replied.replies.map(({ id }) => id)).toEqual([isNew]);
  expect(stands(replied)).toEqual(stands(comment));
  const baker = await idOf('Baker');
  expect(stands(await answer('Baker', 'too sweet'))).toEqual(['awaiting', [ANN, mia], [[], [baker]], []]);
  await answer('Mia', '👍 lgtm');
  await expect(asking.answer({ ...one, option: 'Too salty', by: 'Ann' })).rejects.toThrow('Too sweet, Other');
  await expect(asking.answer({ ...one, option: 'other', by: 'Ann' })).rejects.toThrow('Provide text');
  const said = await answer('Ann', 'other', 'Only with sugar');
  expect(stands(said)).toEqual(['answered', [], [[mia], [baker]], [ANN]]);
  expect(said.replies.at(-1)).toMatchObject({ text: 'Only with sugar', who: { user: ANN } });

  /** What each user did last, in the activity of everything. In that of the task it stands with the question. */
  const lines = async (tab: string) => {
    const found = await asking.find({ tab, view: 'timeline', filters: { by: [ANN, mia] } });
    return eventsIn(found)
      .map(({ says }) => says)
      .filter((says) => says.startsWith('Answered'));
  };
  expect(await lines('work/activity')).toEqual(['Answered: Other', 'Answered: 👍 lgtm']);
  expect(await lines(`${mia}/activity`)).toEqual(['Answered: 👍 lgtm']);
  expect(await lines(`${await idOf(EGGS)}/activity`)).toEqual([]);

  const { comment: taken } = await asking.deleteAnswer({ ...one, by: 'Ann' });
  expect([stands(taken)[1], taken.replies.length]).toEqual([[ANN], 2]);
  await asking.resolve({ ...one, by: 'Mia' });
  await expect(answer('Ann', '👍 lgtm')).rejects.toThrow('Reopen it first');
  expect(stands((await asking.reopen({ ...one, by: 'Mia' })).comment)[0]).toBe('awaiting');
});

test('a question stays with whoever it is for, and with whoever asked, until that one closes it', async () => {
  const asked = { text: 'Delete this?', options: ['Yes', 'No'], for: ['Ann'], by: 'Baker' };
  const { comment } = await asking.comment({ name: LANTERN, ...asked });
  const one = { name: LANTERN, comment: comment.id };
  const { comment: first } = await asking.reply({ ...one, ...asked, text: 'And this?' });
  const second = { name: LANTERN, comment: String(first.replies[0]?.id) };
  const found = async (filters: Record<string, string[]>) => {
    const answer = await asking.find({
      tab: 'work/activity',
      view: 'timeline',
      filters: { by: ['Baker'], ...filters },
    });
    return eventsIn(answer).map(({ question }) => question?.id);
  };
  await asking.answer({ ...second, option: 'No', by: 'Ann' });
  expect(await found({ for: ['Ann'], question: ['awaiting'] })).not.toContain(second.comment);
  const open = await found({ for: ['Ann'], question: ['awaiting', 'answered'] });
  expect(open).toEqual(expect.arrayContaining([one.comment, second.comment]));
  expect(await found({ question: ['answered'] })).toContain(second.comment);

  await expect(asking.closeQuestion({ ...second, by: 'Ann' })).rejects.toThrow('only close your own');
  const { comment: acted } = await asking.closeQuestion({ ...second, by: 'Baker' });
  expect(acted.replies.map(stands)).toEqual([['closed', [], [[], [ANN]], []]]);
  await expect(asking.answer({ ...second, option: 'Yes', by: 'Ann' })).rejects.toThrow('is closed');
  // Whoever answered before that and never heard of it can send it again
  expect(await asking.answer({ ...second, option: 'No', by: 'Ann' })).toMatchObject({ isNew: false });
  expect(await asking.closeQuestion({ ...second, by: 'Baker' })).toMatchObject({ isNew: false });
  const { comment: left } = await asking.closeQuestion({ ...one, by: 'Baker' });
  expect(stands(left)).toEqual(['closed', [ANN], [[], []], []]);
  const closed = await found({ question: ['closed'] });
  expect(new Set(closed)).toEqual(new Set([one.comment, second.comment]));
});

test('a task keeps a copy of what is shown with a comment', async () => {
  const { comment } = await asking.comment({ name: EGGS, files: ['notes/oven.txt', 'https://a.example/b'], ...byAnn });
  expect(comment.files).toMatchObject([{ name: 'oven.txt', bytes: 3 }, { link: 'https://a.example/b' }]);
  expect(comment.files?.[0]?.path).toMatch(/^glopper\/work\/.+\/files\/\w+\/oven\.txt$/u);
});

test('a file with a very long name gets one that Git takes, and is still called the same', async () => {
  const { row } = await asking.add({
    type: 'task',
    name: 'Bake a very long loaf of bread for everyone',
    properties: { 'requested-by': 'ann' },
    by: 'ann',
  });
  const [long, other] = ['a', 'b'].map((end) => `${'The oven at night '.repeat(8)}${end}.png`);
  const files = [`notes/${long}`, `notes/${other}`, `${'deep/'.repeat(20)}oven.png`];
  for (const file of files) put(root, file, file);
  const { comment } = await asking.comment({ name: row.id, files, ...byAnn });
  const again = await asking.comment({ name: row.id, files, id: comment.id, ...byAnn });
  expect(again.comment.files).toEqual(comment.files);
  expect(comment.files?.map(({ name }) => name)).toEqual([long, other, 'oven.png']);
  const copies = saved().filter((file) => file.includes(`/files/${comment.id}/`));
  expect(copies.toSorted()).toEqual(comment.files?.map(({ path }) => path).toSorted());
  expect(new Set(copies).size).toBe(3);
  for (const copy of copies) expect(copy).toMatch(/^.{1,146}\.png$/u);
});

/** Where the copies of these files are, in the folder of their comment. */
const shown = async (...files: string[]) => {
  const { comment } = await asking.comment({ name: EGGS, files, ...byAnn });
  return comment.files?.map(({ path }) => path?.replace(/^.*\/files\/\w+\//u, ''));
};

test('a comment on an asset has a copy of a file from elsewhere, and names one of the asset where it is', async () => {
  const before = await asking.show({ name: LANTERN });
  const files = ['notes/oven.txt', 'base.txt', 'https://a.example/b'];
  const sent = { name: LANTERN, id: newId(), files, ...byAnn };
  const { comment } = await asking.comment(sent);
  expect(await asking.comment(sent)).toMatchObject({ comment });
  const inRecord = new RegExp(`^glopper/work/.+/files/${comment.id}/`, 'u');
  expect(comment.files?.map(({ path }) => path.replace(inRecord, 'COPY/'))).toEqual([
    'COPY/oven.txt',
    'art/lantern-0/base.txt',
    files[2],
  ]);
  expect((await asking.show({ name: LANTERN })).workflow).toEqual(before.workflow);
});

test('files shown together lie to each other as they did, so a document finds its pictures', async () => {
  for (const place of ['notes/pictures/cake.png', 'art/lamp.png']) put(root, place, place);
  expect(await shown('notes/oven.txt', 'notes/pictures/cake.png')).toEqual(['oven.txt', 'pictures/cake.png']);
  expect(await shown('notes/oven.txt', 'art/lamp.png')).toEqual(['notes/oven.txt', 'art/lamp.png']);
});

test('a comment on a file knows its step and what was in it, and says when that has changed', async () => {
  const { comment } = await asking.comment({ name: LANTERN, text: 'Dark', on: { path: 'base.txt' }, ...byAnn });
  put(root, 'art/lantern-0/base.txt', 'other');
  const later = await asking.reply({ name: LANTERN, comment: comment.id, text: 'Now?', ...byAnn });
  expect(comment.file).toMatchObject({ step: 'base.bake', path: 'art/lantern-0/base.txt' });
  expect(comment.state).toBeUndefined();
  expect(later.comment.state).toBe('changed');
});

test.each([
  ['nobody who says it', { by: undefined }, 'Specify a user with --by NAME'],
  ['an ID that nobody has', { by: 'zzzzzzzzzz' }, "zzzzzzzzzz is not on this project's team"],
  ['options for nobody', { options: ['Yes'] }, 'specify who must answer'],
  ['a question for somebody who is not on the team', { options: ['Yes'], for: ['Zed'] }, 'No user on the team'],
  ['info that nothing has', { info: { account: 'a' } }, 'Unknown info field account'],
  ['a user', { name: ANN }, 'Ann is a user'],
  ['a file that is not there', { files: ['notes/gone.txt'] }, 'File not found: notes/gone.txt'],
  ['a file of Git', { files: ['.git/config'] }, 'cannot reference files inside .git'],
  ['what Glopper makes for itself', { files: ['.glopper/cache.db'] }, 'cannot reference files inside .glopper'],
  ['the same by its short name', { files: ['GLOPPE~1/cache.db'] }, 'File not found: GLOPPE~1/cache.db'],
  ['a file nobody attached', { name: LANTERN, on: { path: 'idea.txt' } }, 'has no file idea.txt'],
])('a comment is refused with %s, and nothing is saved', async (_, wrong, why) => {
  const before = saved();
  await expect(asking.comment({ name: EGGS, text: 'So', ...byAnn, ...wrong })).rejects.toThrow(why);
  expect(saved()).toEqual(before);
});

test.skipIf(isInMemory)('a comment is refused with a file behind a link', async () => {
  const outside = linkOut(root, 'notes/out');
  const files = ['notes/out/secret.txt'];
  await expect(asking.comment({ name: EGGS, text: 'So', ...byAnn, files })).rejects.toThrow(
    `File not found: ${files[0]}`,
  );
  remove(outside);
});
