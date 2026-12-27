import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { z } from 'zod';
import { bakery, extensionAt, INSTALLED } from '#backend/calls/sample.ts';
import { fileFor } from './files.ts';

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
