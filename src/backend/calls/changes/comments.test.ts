import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { INSTALLED } from '#backend/cache/sample-extension.ts';
import { RandomProject } from '#backend/cache/sample.ts';
import { newId } from '#backend/files/ids.ts';
import { look } from '#backend/files/look.ts';
import * as places from '#backend/files/places.ts';
import { ANN, linkOut, put, remove } from '#backend/files/sample.ts';
import { Asking } from '#backend/calls/ask-all.ts';
import { Here } from '#backend/calls/here.ts';
import { event } from '#calls/shapes/activity.ts';

// Always noon, so that an hour later is the same day at any time this runs
vi.useFakeTimers({ toFake: ['Date'], now: new Date().setHours(12, 0, 0, 0) });

const { root } = new RandomProject(1);
let outside: string;
const here = new Here([{ id: 'bakery', folder: root }], INSTALLED, root);
const asking = new Asking(here, 'bakery');
beforeAll(() => {
  put(root, 'notes/oven.txt', 'Hot');
  put(root, '.git/config', 'url = 1');
  outside = linkOut(root, 'notes/out');
});
afterAll(() => {
  vi.useRealTimers();
  here.close();
  remove(root);
  remove(outside);
});

const LANTERN = 'Lantern lantern-0';
const EGGS = 'Buy eggs lantern-0';
const saved = () => [...look(root).files.keys()];
const byAnn = { by: 'ann', info: { 'agent-harness': 'Oven' } };

test('a comment is saved, answered, resolved and opened again', async () => {
  const { comment } = await asking.comment({ name: EGGS, text: 'How many?', ...byAnn });
  const one = { name: EGGS, comment: comment.id };
  await asking.reply({ ...one, text: 'Six', by: 'Theo' });
  const resolved = await asking.resolve({ ...one, ...byAnn });
  await expect(asking.resolve({ ...one, ...byAnn })).rejects.toThrow('already resolved');
  const { comment: now } = await asking.reopen({ ...one, text: 'Or ten?', ...byAnn });
  expect(comment).toMatchObject({
    text: 'How many?',
    who: { user: ANN, info: { 'agent-harness': 'Oven' } },
    resolved: false,
  });
  expect(resolved.comment.resolved).toBe(true);
  expect(now).toMatchObject({
    resolved: false,
    replies: [{ text: 'Six', who: { name: 'Theo' } }, { resolved: true }, { resolved: false, text: 'Or ten?' }],
  });
});

test('only what an agent sent for a person says what sent it', async () => {
  await asking.add({ type: 'user', name: 'Baker', userType: 'agent' });
  const noteOf = async (who: { by: string; info?: Record<string, string> }) =>
    (await asking.comment({ name: EGGS, text: 'How many?', ...who })).comment.who?.note;
  expect(await noteOf(byAnn)).toBe('Sent by Oven');
  expect(await noteOf({ by: 'ann' })).toBeUndefined();
  expect(await noteOf({ ...byAnn, by: 'Baker' })).toBeUndefined();
  expect(await noteOf({ ...byAnn, by: 'Theo' })).toBeUndefined();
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
    const { asset, row } = await asking.show({ name: LANTERN });
    const files = asset?.steps.map((step) => step.files.map(({ comments }) => comments));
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
  put(root, early, JSON.stringify({ format: 1, what: 'commented', answers: comment.id, resolved: true }));
  const { comment: now } = await asking.reopen({ name: EGGS, comment: comment.id, ...byAnn });
  expect([now.resolved, now.replies.map((one) => one.resolved)]).toEqual([false, [true, false]]);
  expect(Date.now() - Date.parse(String(now.replies[1]?.at))).toBeLessThan(60_000); // it still says when it really was
  const { lines } = await asking.find({ tab: 'work/activity', view: 'timeline' });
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

test('whoever asks for a response finds what still waits, and then each answer until it is dealt with', async () => {
  const buttons = ['👍 lgtm', 'Too sweet'];
  const ask = async (name: string) => (await asking.comment({ name, text: 'Ship it?', buttons, ...byAnn })).comment;
  const [eggs, lantern] = [await ask(EGGS), await ask(LANTERN)];
  await asking.reply({ name: EGGS, comment: eggs.id, text: 'The eggs, I mean', ...byAnn }); // which answers nothing
  /** What Ann asked, with what it offers and the last reply, in the activity of everything and in what Ann did. */
  const found = async (response: string) => {
    const filters = { response: [response], by: [ANN] };
    const lists = ['work/activity', `${ANN}/activity`].map((tab) => asking.find({ tab, view: 'timeline', filters }));
    const [all, own] = (await Promise.all(lists)).map(({ lines }) =>
      lines
        .map((line) => event.parse(Reflect.get(line, 'event')).comment)
        .map((comment) => [comment?.id, comment?.buttons, comment?.replies.at(-1)?.text]),
    );
    expect(new Set(own)).toEqual(new Set(all));
    return new Set(all);
  };
  const [asked, other] = [
    [eggs.id, buttons, 'The eggs, I mean'],
    [lantern.id, buttons, undefined],
  ];
  expect(await found('awaiting')).toEqual(new Set([asked, other]));

  const { comment: now } = await asking.reply({ name: EGGS, comment: eggs.id, text: '👍 lgtm', by: 'Theo' });
  expect(await found('awaiting')).toEqual(new Set([other]));
  expect(await found('answered')).toEqual(new Set([[eggs.id, undefined, '👍 lgtm']]));

  await asking.deleteComment({ name: EGGS, comment: String(now.replies[1]?.id), by: 'Theo' });
  expect(await found('awaiting')).toEqual(new Set([[eggs.id, buttons, undefined], other]));
  await asking.resolve({ name: EGGS, comment: eggs.id, ...byAnn });
  await asking.resolve({ name: LANTERN, comment: lantern.id, ...byAnn });
  expect([await found('awaiting'), await found('answered')]).toEqual([new Set(), new Set()]);
});

test('of a thread only its newest question waits, once for whoever asked and once in the activity of its record', async () => {
  const buttons = ['👍 lgtm'];
  const { comment } = await asking.comment({ name: EGGS, text: 'Brown ones', by: 'Theo' });
  const one = { name: EGGS, comment: comment.id };
  await asking.reply({ ...one, text: 'Like these?', buttons, ...byAnn });
  await asking.reply({ ...one, text: 'Which ones?', by: 'Theo' });
  const { comment: now } = await asking.reply({ ...one, text: 'The big ones?', buttons, ...byAnn });
  const says = [now.replies.map(({ response }) => response), now.replies.map((reply) => reply.buttons)];
  expect(says).toEqual([
    [undefined, undefined, 'awaiting'],
    [undefined, undefined, buttons],
  ]);
  const { id } = (await asking.show({ name: EGGS })).row;
  const lists = ['work/activity', `${ANN}/activity`, `${id}/activity`].map((tab) =>
    asking.find({ tab, view: 'timeline', filters: { response: ['awaiting'] } }),
  );
  expect((await Promise.all(lists)).map(({ count }) => count)).toEqual([1, 1, 1]);
  await asking.resolve({ ...one, by: 'Theo' });
});

test('the words of a reply that was saved can still resolve the comment', async () => {
  const { comment } = await asking.comment({ name: EGGS, text: 'Paid?', ...byAnn });
  const done = { name: EGGS, comment: comment.id, text: 'Done', draft: newId(), ...byAnn };
  await asking.reply(done);
  await asking.reply(done);
  const { comment: now } = await asking.resolve(done);
  expect([now.resolved, now.replies.length]).toEqual([true, 2]);
});

test('a task keeps a copy of what is shown with a comment', async () => {
  const { comment } = await asking.comment({ name: EGGS, files: ['notes/oven.txt', 'https://a.example/b'], ...byAnn });
  expect(comment.files).toMatchObject([{ name: 'oven.txt', bytes: 3 }, { link: 'https://a.example/b' }]);
  expect(comment.files?.[0]?.path).toMatch(/^glopper\/tasks\/.+\/files\/\w+\/oven\.txt$/u);
});

/** Where the copies of these files are, in the folder of their comment. */
const shown = async (...files: string[]) => {
  const { comment } = await asking.comment({ name: EGGS, files, ...byAnn });
  return comment.files?.map(({ path }) => path?.replace(/^.*\/files\/\w+\//u, ''));
};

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
  ['nobody who says it', { by: undefined }, 'Specify who made this change'],
  ['an ID that nobody has', { by: 'zzzzzzzzzz' }, 'No user on the team'],
  ['info that nothing has', { info: { account: 'a' } }, 'Unknown info field account'],
  ['a user', { name: ANN }, 'Ann is a user'],
  ['a file that is not there', { files: ['notes/gone.txt'] }, 'File not found: notes/gone.txt'],
  ['a file of Git', { files: ['.git/config'] }, 'cannot reference files inside .git'],
  ['what Glopper makes for itself', { files: ['.glopper/cache.db'] }, 'cannot reference files inside .glopper'],
  ['the same by its short name', { files: ['GLOPPE~1/cache.db'] }, 'File not found: GLOPPE~1/cache.db'],
  ['a file behind a link', { files: ['notes/out/secret.txt'] }, 'File not found: notes/out/secret.txt'],
  ['a file beside those of the asset', { name: LANTERN, files: ['notes/oven.txt'] }, 'is outside art/lantern-0'],
  ['a file nobody handed in', { name: LANTERN, on: { path: 'idea.txt' } }, 'has no file idea.txt'],
])('a comment is refused with %s, and nothing is saved', async (_, wrong, why) => {
  const before = saved();
  await expect(asking.comment({ name: EGGS, text: 'So', ...byAnn, ...wrong })).rejects.toThrow(why);
  expect(saved()).toEqual(before);
});
