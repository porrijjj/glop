import { createServer } from 'node:http';
import { QueryObserver } from '@tanstack/react-query';
import { afterEach, expect, test, vi } from 'vitest';
import { projectId } from '#calls/shapes/ids.ts';
import { madeUp } from '#page/made-up/answers.ts';
import { serve } from '#page/made-up/server.ts';
import { connect } from './connection.ts';
import { askLines } from './lines.ts';

const project = projectId.parse('saltport');
const question = { project, tab: 'tasks/all' };
const ends: (() => unknown)[] = [];
afterEach(async () => {
  await Promise.all(ends.splice(0).map((end) => end()));
});

async function start(records = madeUp(1000), wanted = 0) {
  const server = createServer();
  const stop = serve(server, records.answers);
  const { promise, resolve } = Promise.withResolvers<void>();
  server.listen(wanted, '127.0.0.1', resolve);
  await promise;
  const address = server.address();
  const end = () => {
    stop();
    server.close();
  };
  ends.push(end);
  return { records, port: typeof address === 'object' ? (address?.port ?? 0) : 0, end };
}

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
  return { ...connection, first: () => String(shown.getCurrentResult().data?.lines[0]?.key) };
}

test('what is on screen follows a change, and glop going away and coming back', async () => {
  const { records, port, end } = await start();
  const page = open(port);
  await vi.waitFor(() => expect(page.first()).toBe('task-0'));
  records.add('New');
  await vi.waitFor(() => expect(page.first()).toBe('New'));

  end();
  await vi.waitFor(() => expect(page.state.get().error).not.toBeNull());
  expect(page.first()).toBe('New');
  records.add('Newer');
  await start(records, port);
  await vi.waitFor(() => expect(page.first()).toBe('Newer'), 5000);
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
  await vi.waitFor(() => expect(page.first()).toBe('task-0'));

  const { promise, resolve } = Promise.withResolvers<void>();
  held = promise;
  records.add('New');
  await vi.waitFor(() => expect(page.queries.isFetching()).toBe(1));
  const seen = vi.fn<() => void>();
  page.client.watch.subscribe({ project }, { onData: seen });
  await vi.waitFor(() => expect(seen).toHaveBeenCalledTimes(1));
  records.add('Newer');
  await vi.waitFor(() => expect(seen).toHaveBeenCalledTimes(2)); // the page has heard of it too, before the answer
  resolve();
  await vi.waitFor(() => expect(page.first()).toBe('Newer'));
});

test('a list asked again also brings the lines on screen, wherever they are now', async () => {
  const { records, port } = await start();
  const { client } = open(port);
  const { lines } = await client.find.query({ ...question, from: 700, take: 1 });
  const more = async () => {
    const found = await askLines(client, question, lines);
    return found.lines.slice(50).map(({ key, at }) => `${at} ${key}`);
  };
  records.add('New');
  expect((await more())[0]).toBe('701 task-700');
  records.remove('task-700');
  expect((await more())[0]).toBe('700 task-699'); // it is gone, so what now stands there
});
