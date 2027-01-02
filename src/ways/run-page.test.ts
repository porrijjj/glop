/** An HTML file runs at an address of its own, which has nothing but what came with it and is gone once nobody looks. */
import type { OutgoingHttpHeaders } from 'node:http';
import { gzipSync } from 'node:zlib';
import { afterAll, expect, test } from 'vitest';
import { z } from 'zod';
import { doing } from '#backend/calls/list.ts';
import { bakery, put } from '#backend/calls/sample.ts';
import { addressOf, listenFor } from './run-address.ts';
import { askAt, cookieFrom } from './sample.ts';
import { serve } from './server.ts';

const { root, here, asking, end } = bakery();
const glopper = await serve(here, { page: { send: (_, response) => response.end('The page') } });
const PAGE = `http://127.0.0.1:${glopper.port}`;
const cookie = await cookieFrom(glopper.open());
afterAll(() => {
  glopper.end();
  end();
});

/** The path of the only file of a new comment. */
const comments = z.object({ comment: z.object({ files: z.tuple([z.object({ path: z.string() })]) }) });
const attached = async (name: string, file: string): Promise<string> => {
  const { comment } = comments.parse(await asking.comment({ name, by: 'ann', files: [file] }));
  return comment.files[0].path;
};

/** Somebody looks at a file until they call `stop`. */
async function run(path: string) {
  const left = new AbortController();
  const runs = doing('play')(here, { project: 'bakery', path }, left.signal)[Symbol.asyncIterator]();
  const { shown } = z.object({ value: z.object({ shown: z.string() }) }).parse(await runs.next()).value;
  const frame = await askAt(glopper.port, shown, { headers: { cookie } });
  const stop = async () => {
    left.abort();
    await runs.next();
  };
  return { shown, frame, at: new URL(/<iframe src="([^"]+)"/u.exec(frame.text)?.[1] ?? ''), stop };
}

/** What a browser gets there. */
const get = (at: URL, path = at.pathname, headers: OutgoingHttpHeaders = {}) =>
  askAt(Number(at.port), path, { headers, ip: at.hostname });

const ID = 'a'.repeat(32);
const files = {
  'index.html': '<script type="module" src="app.mjs"></script>',
  'app.mjs': 'load()',
  'data/level.bin': '12345',
  'build.js.gz': gzipSync('run()'),
};
/** Whom Vite lets read its files when nobody has told it otherwise. */
const TRUSTED = /^https?:\/\/(?:(?:[^:]+\.)?localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/u;

test('a game gets its own files and nothing else, for as long as somebody looks', async () => {
  for (const [name, content] of Object.entries(files)) put(root, `builds/harbor/${name}`, content);
  const path = await attached('Buy eggs lantern-0', 'builds/harbor');
  const other = await attached('Lantern lantern-0', 'builds/harbor/app.mjs');
  const { shown, frame, at, stop } = await run(path);
  expect(frame.headers['content-security-policy']).toContain(`frame-src ${at.origin};`);
  expect(at.origin).not.toMatch(TRUSTED);

  const first = await get(at);
  expect(first).toMatchObject({ code: 200, text: files['index.html'] });
  expect(first.headers).toMatchObject({ 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  const code = await get(at, '/app.mjs?v=2');
  expect(code.headers['content-security-policy']).toContain(`frame-ancestors 'self' ${PAGE}; sandbox allow-scripts`);
  expect(code.headers).toMatchObject({
    'content-type': 'text/javascript; charset=utf-8',
    'cross-origin-resource-policy': 'same-origin', // so that no other website can read it
  });
  expect(await get(at, '/data/level.bin')).toMatchObject({ code: 200, text: '12345' });
  expect((await get(at, '/build.js.gz')).headers).toMatchObject({ 'content-encoding': 'gzip' });

  for (const wrong of ['/', '/gone.js', `/${other}`, '/..%2F..%2F..%2Fwork.json', '/%zz', '/calls', '/open?key=1'])
    expect(await get(at, wrong, { cookie })).toMatchObject({ code: 404 });
  for (const as of [{ host: 'site.example' }, { 'sec-fetch-dest': 'document' }, { 'sec-fetch-dest': 'serviceworker' }])
    expect(await get(at, at.pathname, as)).toMatchObject({ code: 403 });
  expect(await askAt(glopper.port, shown)).toMatchObject({ code: 403 });

  await stop();
  await expect(get(at)).rejects.toThrow('ECONNREFUSED');
  expect(await askAt(glopper.port, shown, { headers: { cookie } })).toMatchObject({ code: 404 });
});

test('it keeps its address, also after a lost connection and with what somebody saved there, and no other file has that one', async () => {
  put(root, 'builds/harbor/index.html', files['index.html']);
  const path = await attached('Buy eggs lantern-0', 'builds/harbor');
  const before = await run(path);
  const after = await run(path);
  expect(after.at.href).toBe(before.at.href);
  await before.stop();
  expect(await get(after.at)).toMatchObject({ code: 200 });
  await after.stop();
  const again = await run(path);
  expect(again.at.href).toBe(before.at.href);
  const other = await run(await attached('Buy eggs lantern-0', 'builds/harbor'));
  expect(other.at.host).not.toBe(before.at.host);
  await other.stop();
  await again.stop();
});

/** It finds one that no computer has. */
const elsewhere = (id: string, tried?: number) => ({ ...addressOf(id, tried), ip: '203.0.113.7' });
test('where a computer has only one address of its own, it is a page on localhost with another name each time', async () => {
  const { server, host } = await listenFor(ID, elsewhere);
  expect(server.address()).toMatchObject({ address: '127.0.0.1' });
  expect(host).toMatch(new RegExp(`^${ID}\\.localhost:\\d+$`, 'u'));
  server.close();
});
