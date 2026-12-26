import { once } from 'node:events';
import { afterAll, afterEach, expect, test, vi } from 'vitest';
import { WebSocket } from 'ws';
import { servingOn } from '#backend/calls/at-home.ts';
import { bakery, INSTALLED } from '#backend/calls/sample.ts';
import { keepServing } from './keep-serving.ts';
import { askAt, cookieFrom } from './sample.ts';
import { tell } from './tell.ts';

/** The folder of a project, and here also of whoever uses this computer. */
const { root: home, end } = bakery();
const elsewhere = `${home}-elsewhere`;
afterAll(end);
afterEach(() => {
  vi.useRealTimers();
});

const HOUR = 3_600_000;

const start = () =>
  keepServing({
    home,
    finds: INSTALLED,
    page: { send: (_, response) => response.end('The page') },
  });

/** Asks whoever answers now, as a command does. */
const say = (what: 'open' | 'choose' | 'end', folder?: string) =>
  tell(servingOn(home), what, folder === undefined ? {} : { folder });

test('one glop opens the page for every command, and a browser is still let in after a new start', async () => {
  const glop = await start();
  expect(await start()).toBeNull();
  const opened = await say('open', home);
  expect(await say('open', elsewhere)).toMatchObject({ refused: `No glop project found in ${elsewhere}` });
  expect((await say('choose', elsewhere))?.id).toHaveLength(43);
  const { port } = servingOn(home);
  const cookie = await cookieFrom(String(opened?.address));
  expect(await askAt(port, '/', { headers: { cookie } })).toMatchObject({ code: 200, text: 'The page' });
  await say('end');
  await glop?.over;
  const next = await start();
  expect(await askAt(port, '/', { headers: { cookie } })).toMatchObject({ code: 200, text: 'The page' });
  await say('end');
  await next?.over;
});

test('it goes on while a page is open, and ends once nobody has one', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] });
  const glop = await start();
  const origin = `http://127.0.0.1:${servingOn(home).port}`;
  const cookie = await cookieFrom(String((await say('open', home))?.address));
  const socket = new WebSocket(`${origin}/calls`, { headers: { origin, cookie } });
  await once(socket, 'open');
  vi.advanceTimersByTime(HOUR);
  expect(await say('open')).toBeDefined();
  socket.close();
  await once(socket, 'close');
  await vi.waitUntil(() => glop?.isWatched() === false);
  vi.advanceTimersByTime(HOUR);
  await glop?.over;
  expect(await say('open')).toBeUndefined();
});
