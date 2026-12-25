import { setTimeout as pause } from 'node:timers/promises';
import { afterAll, expect, test } from 'vitest';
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

const start = (rest?: number) =>
  keepServing({
    home,
    installed: INSTALLED,
    page: { send: (_, response) => response.end('The page') },
    ...(rest !== undefined && { rest }),
  });

/** Asks whoever answers now, as a command does. */
const say = (what: 'open' | 'end', folder?: string) =>
  tell(servingOn(home), what, folder === undefined ? {} : { folder });

test('one glop opens the page for every command, and a browser is still let in after a new start', async () => {
  const glop = await start();
  expect(await start()).toBeNull();
  const opened = await say('open', home);
  expect(await say('open', elsewhere)).toMatchObject({ refused: `There is no project in ${elsewhere}` });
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
  const glop = await start(200);
  const origin = `http://127.0.0.1:${servingOn(home).port}`;
  const cookie = await cookieFrom(String((await say('open', home))?.address));
  const socket = new WebSocket(`${origin}/calls`, { headers: { origin, cookie } });
  const { promise: closed, resolve } = Promise.withResolvers<void>();
  socket.on('close', resolve);
  expect(await Promise.race([glop?.over.then(() => 'ended'), pause(500, 'open')])).toBe('open');
  socket.close();
  await closed;
  await glop?.over;
  expect(await say('open')).toBeUndefined();
});
