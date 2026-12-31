// @vitest-environment happy-dom
import { QueryObserver } from '@tanstack/react-query';
import { afterAll, afterEach, expect, test, vi } from 'vitest';
import { does, glopperWith, project } from '#page/testing/glopper.ts';
import { soon } from '#page/testing/soon.ts';
import { connect } from './connect.ts';
import { askList, movedBetween, type Found, type Group } from './lines.ts';

type Key = Group['key'];
type Line = Found['lines'][number];
const question = { project, tab: 'tasks/all' };
const glopper = await glopperWith(1000);
const { find } = does;
const ends: (() => unknown)[] = [];
afterAll(glopper.close);
afterEach(async () => {
  await Promise.all(ends.splice(0).map((end) => end()));
  vi.restoreAllMocks();
  glopper.undo();
});

async function start(wanted = 0) {
  const server = await glopper.start(wanted);
  ends.push(server.end);
  return server;
}

const recordOf = (line?: Line) => (line && 'row' in line ? line.row.name : undefined);

/** A page with the first lines on screen. */
function open(port: number) {
  const connection = connect(`ws://127.0.0.1:${port}/calls`);
  const { client, queries, ask, refresh } = connection;
  client.watch.subscribe({ project }, { onData: ({ version }) => void (version !== null && refresh(version)) });
  const shown = new QueryObserver(queries, ask.find.queryOptions(question));
  ends.push(
    shown.subscribe(() => {}),
    () => queries.clear(),
    () => connection.close(),
  );
  return { ...connection, first: () => recordOf(shown.getCurrentResult().data?.lines[0]) };
}

test('what is on screen follows a change, and Glopper going away and coming back', async () => {
  const { port, end } = await start();
  const page = open(port);
  await soon(() => expect(page.first()).toBe('Task 1'));
  glopper.add('New');
  await soon(() => expect(page.first()).toBe('New'));

  end();
  await soon(() => expect(page.state.get().error).not.toBeNull());
  expect(page.first()).toBe('New');
  glopper.add('Newer');
  await start(port);
  await soon(() => expect(page.first()).toBe('Newer'));
});

test('a change that comes while an answer is on its way is not missed', async () => {
  let held = Promise.resolve();
  vi.spyOn(does, 'find').mockImplementation(async (...asked) => {
    const answer = await find(...asked);
    await held;
    return answer;
  });
  const { port } = await start();
  const page = open(port);
  await soon(() => expect(page.first()).toBe('Task 1'));

  const { promise, resolve } = Promise.withResolvers<void>();
  held = promise;
  glopper.add('New');
  await soon(() => expect(page.queries.isFetching()).toBe(1));
  const seen = vi.fn<() => void>();
  page.client.watch.subscribe({ project }, { onData: seen });
  await soon(() => expect(seen).toHaveBeenCalledTimes(1));
  glopper.add('Newer');
  await soon(() => expect(seen).toHaveBeenCalledTimes(2)); // the page has heard of it too, before the answer
  resolve();
  await soon(() => expect(page.first()).toBe('Newer'));
});

test('one question brings all that is on the screen, wherever it is after a change', async () => {
  const finding = vi.spyOn(does, 'find');
  const { calls } = await start();
  const { client, close } = connect(calls);
  ends.push(close);
  const asked = { project, tab: 'tasks/statuses' };
  const first = await askList(client, asked, () => []);
  const [todo, doing] = first.groups.map(({ key }) => key) as [Key, Key];
  const { lines } = await client.find.query({ ...asked, under: todo, from: 240, take: 10 });
  const { lines: others } = await client.find.query({ ...asked, under: doing, take: 8 });
  const [second = ''] = others.map(recordOf);
  const top = { under: todo, at: 240, follow: { at: 240, lines: lines.map(({ key }) => key) } };
  const drawn = [
    { under: todo, from: 235, to: 250 },
    { under: doing, from: 0, to: 8 },
  ];
  finding.mockClear();

  glopper.toTop(241); // the line at the top, which is not followed there
  for (let i = 0; i < 20; i += 1) glopper.add(`New ${i}`);
  const now = await askList(client, asked, () => [{ from: first, drawn, top }]);
  expect(finding).toHaveBeenCalledTimes(1);
  const at = (name: string) => now.lines.find((line) => recordOf(line) === name)?.at;
  expect(movedBetween(first, now, todo)).toBe(20);
  expect([at('Task 242'), at(second)]).toEqual([261, 0]);
  expect(now.lines).toHaveLength(15 + others.length);
});

test('a change is quick also with thousands of answers held', () => {
  const { queries, refresh, close } = connect('ws://127.0.0.1:9/calls');
  ends.push(
    () => queries.clear(), // each answer has a timer
    () => void close(), // nothing answers there
  );
  for (let i = 0; i < 5000; i += 1) queries.setQueryData(['held', i], { version: '1' });
  const before = performance.now();
  void refresh('2');
  expect(performance.now() - before).toBeLessThan(5000); // one by one it takes a minute
  expect(queries.getQueryState(['held', 4999])?.isInvalidated).toBe(true);
});
