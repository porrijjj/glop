// @vitest-environment happy-dom
import { QueryObserver } from '@tanstack/react-query';
import { afterEach, expect, test, vi } from 'vitest';
import { projectId } from '#calls/shapes/ids.ts';
import { madeUp } from '#page/made-up/answers.ts';
import { soon } from '#page/made-up/soon.ts';
import { start as serveAt } from '#page/made-up/start.ts';
import { connect } from './connection.ts';
import { askList, movedBetween, type Found, type Group } from './lines.ts';

type Key = Group['key'];
type Line = Found['lines'][number];
const project = projectId.parse('saltport');
const question = { project, tab: 'tasks/all' };
const ends: (() => unknown)[] = [];
afterEach(async () => {
  await Promise.all(ends.splice(0).map((end) => end()));
});

async function start(records = madeUp(1000), wanted = 0) {
  const server = await serveAt(records.answers, wanted);
  ends.push(server.end);
  return { records, ...server };
}

const recordOf = (line?: Line) => (line && 'row' in line ? String(line.row.id) : undefined);

/** A page with the first lines on screen. */
function open(port: number) {
  const connection = connect(`ws://127.0.0.1:${port}/calls`);
  const { client, queries, ask, refresh } = connection;
  client.watch.subscribe({ project }, { onData: ({ version }) => version !== null && refresh(version) });
  const shown = new QueryObserver(queries, ask.find.queryOptions(question));
  ends.push(
    shown.subscribe(() => {}),
    () => queries.clear(),
    () => connection.close(),
  );
  return { ...connection, first: () => recordOf(shown.getCurrentResult().data?.lines[0]) };
}

test('what is on screen follows a change, and glop going away and coming back', async () => {
  const { records, port, end } = await start();
  const page = open(port);
  await soon(() => expect(page.first()).toBe('task-0'));
  records.add('New');
  await soon(() => expect(page.first()).toBe('New'));

  end();
  await soon(() => expect(page.state.get().error).not.toBeNull());
  expect(page.first()).toBe('New');
  records.add('Newer');
  await start(records, port);
  await soon(() => expect(page.first()).toBe('Newer'));
});

test('a change that comes while an answer is on its way is not missed', async () => {
  const records = madeUp(10);
  const { find } = records.answers;
  let held = Promise.resolve();
  records.answers.find = async (input) => {
    const answer = await find(input);
    await held;
    return answer;
  };
  const { port } = await start(records);
  const page = open(port);
  await soon(() => expect(page.first()).toBe('task-0'));

  const { promise, resolve } = Promise.withResolvers<void>();
  held = promise;
  records.add('New');
  await soon(() => expect(page.queries.isFetching()).toBe(1));
  const seen = vi.fn<() => void>();
  page.client.watch.subscribe({ project }, { onData: seen });
  await soon(() => expect(seen).toHaveBeenCalledTimes(1));
  records.add('Newer');
  await soon(() => expect(seen).toHaveBeenCalledTimes(2)); // the page has heard of it too, before the answer
  resolve();
  await soon(() => expect(page.first()).toBe('Newer'));
});

test('one question brings all that is on the screen, wherever it is after a change', async () => {
  const { records, calls } = await start();
  const { client, close } = connect(calls);
  ends.push(close);
  const asked = { project, tab: 'tasks/statuses' };
  const first = await askList(client, asked, []);
  const [todo, doing] = first.groups.map(({ key }) => key) as [Key, Key];
  const { lines } = await client.find.query({ ...asked, under: todo, from: 240, take: 10 });
  const top = { under: todo, at: 240, lines: lines.map(({ key }) => key) };
  const drawn = [
    { under: todo, from: 235, to: 250 },
    { under: doing, from: 0, to: 8 },
  ];
  const find = vi.spyOn(records.answers, 'find');

  records.toTop('task-960'); // the line at the top, which is not followed there
  for (let i = 0; i < 20; i += 1) records.add(`New ${i}`);
  const now = await askList(client, asked, [{ from: first, drawn, top }]);
  expect(find).toHaveBeenCalledTimes(1);
  const at = (id: string) => now.lines.find((line) => recordOf(line) === id)?.at;
  expect(movedBetween(first, now, todo)).toBe(20);
  expect([at('task-964'), at('task-1')]).toEqual([261, 0]);
  expect(now.lines).toHaveLength(23);
});

test('a change is quick also with thousands of answers held', () => {
  const { queries, refresh, close } = connect('ws://127.0.0.1:9/calls');
  ends.push(
    () => queries.clear(), // each answer has a timer
    () => void close(), // nothing answers there
  );
  for (let i = 0; i < 5000; i += 1) queries.setQueryData(['held', i], { version: '1' });
  const before = performance.now();
  refresh('2');
  expect(performance.now() - before).toBeLessThan(5000); // one by one it takes a minute
  expect(queries.getQueryState(['held', 4999])?.isInvalidated).toBe(true);
});
