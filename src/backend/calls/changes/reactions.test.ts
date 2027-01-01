import { afterAll, expect, test } from 'vitest';
import { INSTALLED } from '#backend/cache/sample-extension.ts';
import { RandomProject } from '#backend/cache/sample.ts';
import { lookAtOnce, put, putUsers, remove } from '#backend/files/sample.ts';
import { Asking } from '#backend/calls/ask-all.ts';
import { Here } from '#backend/calls/here.ts';
import { event } from '#calls/shapes/activity.ts';

const { root } = new RandomProject(1);
putUsers(root, 'Theo', 'Mia');
const here = new Here([{ id: 'bakery', folder: root }], INSTALLED, root);
const asking = new Asking(here, 'bakery');
afterAll(() => {
  here.close();
  remove(root);
});

const EGGS = 'Buy eggs lantern-0';
const saved = () => lookAtOnce(root).files.size;
/** The comments and replies about something brown that Ann finds. */
async function found(asked: object) {
  const { lines } = await asking.find({ words: 'brown', me: 'ann', take: 200, ...asked });
  return lines.map((line) => event.parse(Reflect.get(line, 'event')).id.split('/').at(-1));
}

test('anybody can react once with each emoji and take it back, however it is written', async () => {
  const { comment } = await asking.comment({ name: EGGS, text: 'How many?', by: 'ann' });
  const one = { name: EGGS, comment: comment.id };
  const before = (await asking.show({ name: EGGS })).row.properties;
  for (const emoji of ['❤', '❤️', '👍🏽', '🇯🇵']) await asking.react({ ...one, emoji, by: 'Theo' });
  const { comment: now } = await asking.react({ ...one, emoji: '👍🏽', by: 'Mia' });
  const { users } = await asking.project();
  const [theo, mia] = ['Theo', 'Mia'].map((name) => users.find((user) => user.name === name)?.id);
  expect(now.reactions).toEqual([
    { emoji: '❤️', by: [theo] },
    { emoji: '👍🏽', by: [theo, mia] },
    { emoji: '🇯🇵', by: [theo] },
  ]);
  const { comment: less } = await asking.deleteReaction({ ...one, emoji: '❤', by: 'Theo' });
  expect(less.reactions?.map(({ emoji }) => emoji)).toEqual(['👍🏽', '🇯🇵']);
  expect((await asking.show({ name: EGGS })).row.properties).toEqual(before);
  const files = saved();
  expect(await asking.deleteReaction({ ...one, emoji: '❤', by: 'Theo' })).toMatchObject({ isNew: false });
  await expect(asking.react({ ...one, emoji: '👍👍', by: 'Theo' })).rejects.toThrow('not a single emoji');
  await expect(asking.react({ ...one, emoji: 'ok', by: 'Theo' })).rejects.toThrow('not a single emoji');
  expect(saved()).toBe(files);
});

test('comments and replies are found one by one by who has reacted and with what', async () => {
  const { comment } = await asking.comment({ name: EGGS, text: 'Brown?', by: 'ann' });
  const one = { name: EGGS, comment: comment.id };
  const replied = async (text: string, by: string) =>
    String((await asking.reply({ ...one, text, by })).comment.replies.at(-1)?.id);
  const [white, green] = [await replied('Brown or white', 'Theo'), await replied('Green', 'ann')];
  await asking.react({ ...one, emoji: '👀', by: 'Theo' });
  await asking.react({ ...one, comment: green, emoji: '✅', by: 'Theo' });
  await asking.react({ ...one, comment: white, emoji: '👀', by: 'ann' });

  const everywhere = { tab: 'work/activity', filters: { kind: ['comment'], reactions: ['Theo 👀'] } };
  expect(await found(everywhere)).toEqual([comment.id]);
  expect(await found({ ...everywhere, filters: { reactions: ['me'] } })).toEqual([white]);
  expect(await found({ tab: 'work/activity', not: { by: ['me'], reactions: ['me ✅'] } })).toEqual([white]);
  const unread = { id: 'unread', name: 'Unread', data: 'activity', filter: { not: { by: 'me', reactions: 'me ✅' } } };
  put(root, 'glopper/pages.json', JSON.stringify({ format: 1, pages: [{ id: 'mine', name: 'Mine', tabs: [unread] }] }));
  await here.look('bakery');
  expect(await found({ tab: 'mine/unread' })).toEqual([white]);
  expect((await asking.project()).notices.join()).not.toContain('pages.json');
  // In its own record a reply stands inside its comment, and one of them has to be all of it
  const own = { tab: `${(await asking.show({ name: EGGS })).row.id}/activity` };
  expect(await found({ ...own, filters: { by: ['Theo'], reactions: ['me 👀'] } })).toEqual([comment.id]);
  expect(await found({ ...own, filters: { by: ['Theo'], reactions: ['✅'] } })).toEqual([]);
  // What only the record says counts for all that happened to it
  await asking.assign({ name: EGGS, user: 'Ann' });
  expect(await found({ ...own, filters: { assignee: ['Ann'], reactions: ['me 👀'] } })).toEqual([comment.id]);
  const { ignored } = await asking.find({ ...own, filters: { reactions: ['Nobody 👀'] } });
  expect(ignored).toEqual([expect.stringContaining('Nobody is not a user')]);
  expect((await asking.choices({ tab: own.tab })).filters).not.toContain('reactions');
});
