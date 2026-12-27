import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { bakery } from '#backend/calls/sample.ts';
import { proofOf } from './proof.ts';
import { askAt } from './sample.ts';
import { serve } from './server.ts';
import { tell } from './tell.ts';

const SECRET = 'a'.repeat(43);
const ADDRESS = 'http://127.0.0.1:1/open?key=1';
const { here, end } = bakery();
const page = { send: () => {} };
const glopper = await serve(here, { page, secret: SECRET, does: { open: () => ({ address: ADDRESS }) } });

/** Another program that listens where glopper was, and answers as glopper would. */
const heard: IncomingHttpHeaders[] = [];
const other = createServer((request, response) => {
  heard.push(request.headers);
  request.resume();
  response.setHeader('proof', 'b'.repeat(43)).end(JSON.stringify({ version: '9.9.9', address: ADDRESS }));
});
beforeAll(async () => {
  const { promise, resolve } = Promise.withResolvers<void>();
  other.listen(0, '127.0.0.1', resolve);
  await promise;
});
afterAll(() => {
  other.close();
  glopper.end();
  end();
});

const post = (headers: Readonly<Record<string, string>> = {}, content = '{}') =>
  askAt(glopper.port, '/open', { method: 'POST', headers, content });
/** The headers of a command that knows this secret. */
async function proving(secret: string, content = '{}') {
  const { text: once } = await askAt(glopper.port, '/once', { method: 'POST' });
  return { once, proof: proofOf(secret, 'open', once, content) };
}

test('another program at the port learns nothing it could use, and nobody believes it', async () => {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it listens at a port, so this is never only a name
  const { port } = other.address() as AddressInfo;
  expect(await tell({ port, secret: SECRET }, 'open')).toBeUndefined();
  expect(heard).toHaveLength(2);
  expect(JSON.stringify(heard)).not.toContain(SECRET);
  const [, { once, proof } = {}] = heard;
  expect(await post({ once: String(once), proof: String(proof) })).toMatchObject({ code: 405 });
});

test('only who knows the secret can ask for something, each time anew, and no page can', async () => {
  const headers = await proving(SECRET);
  expect((await post(headers)).text).toContain(ADDRESS);
  expect(await post(headers)).toMatchObject({ code: 405 });
  expect(await post()).toMatchObject({ code: 405 });
  expect(await post(await proving('b'.repeat(43)))).toMatchObject({ code: 405 });
  expect(await post(await proving(SECRET), '{"folder":"/"}')).toMatchObject({ code: 405 });
  const own = { ...(await proving(SECRET)), origin: `http://127.0.0.1:${glopper.port}` };
  expect(await post(own)).toMatchObject({ code: 405 });
  const site = { ...(await proving(SECRET)), host: `site.example:${glopper.port}` };
  expect(await post(site)).toMatchObject({ code: 403 });
});
