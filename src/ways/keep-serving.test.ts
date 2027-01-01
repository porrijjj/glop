import { once } from 'node:events';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, afterEach, expect, test, vi } from 'vitest';
import { WebSocket } from 'ws';
import { knownOn, servingOn } from '#backend/calls/at-home.ts';
import { bakery, eventsIn, INSTALLED, newProject, put, putProject, remove } from '#backend/calls/sample.ts';
import { keepServing } from './keep-serving.ts';
import { askAt, cookieFrom } from './sample.ts';
import { tell } from './tell.ts';

/** The folder of a project, and here also of whoever uses this computer. */
const { root: home, asking, end } = bakery();
const elsewhere = `${home}-elsewhere`;
afterAll(end);
afterEach(() => {
  vi.useRealTimers();
});

const EGGS = 'Buy eggs lantern-0';
const HOUR = 3_600_000;
/** After this long, it looks whether somebody still uses it. */
const MOMENT = 5000;

/** Opens a page of the project, as a browser does. */
async function openPage(address: string): Promise<WebSocket> {
  const { port } = await servingOn(home);
  const origin = `http://127.0.0.1:${port}`;
  const socket = new WebSocket(`${origin}/calls`, { headers: { origin, cookie: await cookieFrom(address) } });
  await once(socket, 'open');
  return socket;
}

const start = () =>
  keepServing({
    home,
    finds: INSTALLED,
    page: { send: (_, response) => response.end('The page') },
  });

/** Asks whoever answers now, as a command does. */
const say = async (what: 'open' | 'choose' | 'wait' | 'leave' | 'end', folder?: string) =>
  tell(await servingOn(home), what, folder === undefined ? {} : { folder });

/** Where the browser is sent that is let in for whoever was `at` this address. */
async function placeAt(at: string): Promise<string | undefined> {
  const serving = await servingOn(home);
  const opened = await tell(serving, 'open', { at });
  const { text } = await askAt(serving.port, String(opened?.address).replace(/^http:\/\/[^/]*/u, ''));
  return /;url=http:\/\/[^/]*(?<to>[^"]*)"/u.exec(text)?.groups?.['to'];
}

test('one Glopper opens the page for every command, and a browser is still let in after a new start', async () => {
  const glopper = await start();
  expect(await start()).toBeNull();
  const opened = await say('open', home);
  expect(await say('open', elsewhere)).toMatchObject({ refused: `No Glopper project found in ${elsewhere}` });
  expect((await say('choose', elsewhere))?.id).toHaveLength(43);
  const { port } = await servingOn(home);
  const cookie = await cookieFrom(String(opened?.address));
  expect(await askAt(port, '/', { headers: { cookie } })).toMatchObject({ code: 200, text: 'The page' });
  await say('end');
  await glopper?.over;
  const next = await start();
  expect(await askAt(port, '/', { headers: { cookie } })).toMatchObject({ code: 200, text: 'The page' });
  await say('end');
  await next?.over;
});

test('the app opens where it was, but only in a project that somebody opened here before', async () => {
  const glopper = await start();
  const folders = [newProject(), newProject(), newProject()] as const;
  const [pier, cafe, never] = folders;
  for (const folder of folders) putProject(folder, {});
  try {
    for (const folder of [pier, cafe]) await say('open', folder);
    const [last, first] = knownOn(home).saved.map(({ id }) => `/?project=${id}`);
    expect(await placeAt('')).toBe(last);
    expect(await placeAt(`/?project=${encodeURIComponent(never)}#/tasks`)).toBe(last);
    expect(await placeAt(`${first}#/tasks`)).toBe(`${first}#/tasks`);
    remove(pier);
    expect(await placeAt(`${first}#/tasks`), 'once it is gone').toBe(last);
  } finally {
    folders.forEach(remove);
    await say('end');
    await glopper?.over;
  }
});

test('whoever waits for its end hears of it only when somebody ended it', async () => {
  const first = await start();
  const heard = say('wait');
  await say('choose'); // so that it has come in
  await say('end');
  expect(await heard).toBeDefined();
  await first?.over;
  const next = await start();
  const cut = say('wait');
  await say('choose');
  next?.end();
  expect(await cut).toBeUndefined();
});

test('it goes on while a page is open, and ends once nobody has one', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] });
  const glopper = await start();
  const socket = await openPage(String((await say('open', home))?.address));
  vi.advanceTimersByTime(HOUR);
  expect(await say('open')).toBeDefined();
  socket.close();
  await once(socket, 'close');
  await vi.waitUntil(() => glopper?.isWatched() === false);
  vi.advanceTimersByTime(HOUR);
  await glopper?.over;
  expect(await say('open')).toBeUndefined();
});

test('it ends soon after the app was closed, unless somebody else has a page or is about to', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  const glopper = await start();
  const close = async () => {
    await say('leave');
    vi.advanceTimersByTime(HOUR);
    return say('choose');
  };
  const opened = await say('open', home);
  expect(await close(), 'while a browser is on its way').toBeDefined();
  const socket = await openPage(String(opened?.address));
  expect(await close(), 'while a page is open').toBeDefined();
  socket.close();
  await once(socket, 'close');
  await vi.waitUntil(() => glopper?.isWatched() === false);
  expect(await close()).toBeUndefined();
  await glopper?.over;
});

test.each(['leave', 'end'] as const)('what the page changed last is saved before it ends (%s)', async (what) => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  const comments = async () =>
    eventsIn(await asking.find({ tab: `${(await asking.show({ name: EGGS })).row.id}/activity` })).length;
  const before = await comments();
  const glopper = await start();
  const opened = await say('open', home);
  const socket = await openPage(String(opened?.address));
  put(home, '.git/index.lock', ''); // everything waits for Git
  const input = { project: knownOn(home).saved[0]?.id, name: EGGS, by: 'Ann', text: 'Rye is back.' };
  socket.send(JSON.stringify({ id: 1, method: 'mutation', params: { path: 'comment', input } }));
  socket.close();
  await once(socket, 'close');
  await vi.waitUntil(() => glopper?.isWatched() === false);
  const ending = say(what);
  await say('choose'); // so that it has come in
  vi.advanceTimersByTime(MOMENT);
  expect(await say('choose')).toBeDefined();
  remove(`${home}/.git`);
  await expect.poll(comments).toBe(before + 1);
  await ending;
  let isOver = false;
  void glopper?.over.then(() => (isOver = true));
  // The comment can be in its file before the call has ended, and then Glopper looks once more
  await vi.waitUntil(() => {
    vi.advanceTimersByTime(MOMENT);
    return isOver;
  });
});

test('the skills that Glopper wrote before are taken away, and what anybody else wrote stays', async () => {
  const [ours, theirs] = ['.claude/skills/glopper', '.agents/skills/glopper'];
  put(home, `${ours}/SKILL.md`, '<!-- Generated by Glopper. Manual edits will be overwritten. -->');
  put(home, `${theirs}/SKILL.md`, 'Mine');
  const glopper = await start();
  await say('end');
  await glopper?.over;
  expect(existsSync(join(home, ours))).toBe(false);
  expect(readFileSync(join(home, theirs, 'SKILL.md'), 'utf8')).toBe('Mine');
});
