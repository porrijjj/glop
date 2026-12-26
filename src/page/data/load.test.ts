import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, expect, test } from 'vitest';
import { load } from './load.ts';

const { signal } = new AbortController();
const server = createServer((request, response) => {
  const file = Buffer.from('0123456789'.repeat(20_000));
  const [, from, until] = /bytes=(\d+)-(\d+)/u.exec(request.headers.range ?? '') ?? [];
  if (request.url === '/pieces' && from !== undefined)
    response.writeHead(206).end(file.subarray(+from, +(until ?? 0) + 1));
  else if (request.url === '/gone') response.writeHead(404).end('Nothing');
  else response.writeHead(200, { 'content-length': file.length, 'content-type': 'audio/ogg' }).end(file);
});
afterEach(() => {
  server.close();
});

test('a piece is the same from a website that only sends whole files, and what is not there is no file', async () => {
  await new Promise<void>((done) => {
    server.listen(0, '127.0.0.1', done);
  });
  const { port } = server.address() as AddressInfo;
  const at = `http://127.0.0.1:${port}`;
  const piece = { from: 100_003, length: 5 };
  const told: number[] = [];
  expect(await (await load(`${at}/pieces`, { signal, piece })).text()).toBe('34567');
  expect(await (await load(`${at}/whole`, { signal, piece })).text()).toBe('34567');
  const whole = await load(`${at}/whole`, { signal, told: (loaded) => told.push(loaded) });
  expect([whole.size, whole.type]).toEqual([200_000, 'audio/ogg']);
  expect(told.at(-1)).toBe(1);
  await expect(load(`${at}/gone`, { signal })).rejects.toThrow('404');
});
