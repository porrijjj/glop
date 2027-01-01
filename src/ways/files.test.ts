import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { type IncomingMessage, request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, onTestFinished, test } from 'vitest';
import { z } from 'zod';
import { bakery, extensionAt, INSTALLED } from '#backend/calls/sample.ts';
import { fileFor } from './files.ts';
import { askAt, cookieFrom } from './sample.ts';
import { serve } from './server.ts';

const file = z.object({ url: z.string(), path: z.string() });

/** Where the extension is on this computer. */
const cakes = mkdtempSync(join(tmpdir(), 'cakes-'));
mkdirSync(join(cakes, 'files'));
for (const name of ['good.txt', 'run.js', 'other.txt']) writeFileSync(join(cakes, 'files', name), name);
const listed = ['files/good.txt', 'files/run.js'];
const { root, here, asking, end } = bakery(() => ({ ...INSTALLED(), extensions: [extensionAt(cakes, listed)] }));
afterAll(() => {
  end();
  rmSync(cakes, { recursive: true, force: true });
});

test('the app shows where a file lies, but only one that the page can have, as long as it is there', async () => {
  writeFileSync(join(root, 'Rye bröd.txt'), 'Rye');
  const { comment } = await asking.comment({ name: 'Buy eggs lantern-0', by: 'Ann', files: ['Rye bröd.txt'] });
  const { url, path } = file.parse(comment.files?.[0]);
  expect(await fileFor(here, url)).toBe(join(root, path));
  const { files: [good] = [] } = await asking.show({ name: 'cakes.validations/taste' });
  expect(await fileFor(here, String(good?.url))).toBe(join(cakes, 'files/good.txt'));

  const others = ['glopper/project.json', '..%2F..%2Fa.txt', '%zz'].map((name) => `/files/bakery/${name}`);
  const all = [...others, '/extensions/cakes/files/run.js', '/extensions/cakes/files/other.txt', '/', ''];
  const found = await Promise.all(all.map((at) => fileFor(here, at)));
  expect(found.filter((one) => one !== undefined)).toEqual([]);
  rmSync(join(root, path));
  expect(await fileFor(here, url)).toBeUndefined();
  expect((await asking.file({ path })).file.state).toBe('missing'); // so the page says it
});

test('a file can be replaced as soon as somebody got it, all of it, only the start or nothing', async () => {
  const glopper = await serve(here, { page: { send: (_, response) => response.end('The page') } });
  onTestFinished(glopper.end);
  const cookie = await cookieFrom(glopper.open());
  writeFileSync(join(root, 'bake.webm'), Buffer.alloc(30_000_000));
  const { comment } = await asking.comment({ name: 'Buy eggs lantern-0', by: 'Ann', files: ['bake.webm'] });
  const { url, path } = file.parse(comment.files?.[0]);
  for (const method of ['GET', 'HEAD'])
    expect(await askAt(glopper.port, url, { method, headers: { cookie } })).toMatchObject({ code: 200 });
  const { promise, resolve } = Promise.withResolvers<IncomingMessage>();
  request(`http://127.0.0.1:${glopper.port}${url}`, { headers: { cookie }, agent: false }, resolve).end();
  const film = await promise;
  expect(film.statusCode).toBe(200);
  film.destroy();
  const replaced = () => {
    writeFileSync(join(root, 'other.webm'), 'Another film');
    renameSync(join(root, 'other.webm'), join(root, path));
    return true;
  };
  await expect.poll(replaced, { timeout: 5000 }).toBe(true); // Node closes a forgotten one too, but only after about 8 seconds
});
