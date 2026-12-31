import { copyFileSync, renameSync, rmSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { fingerprint } from '#backend/files/read-on-computer.ts';
import { fill, put, remove, taskNamed } from '#backend/files/sample.ts';
import { look, opened } from './sample-open.ts';
import { RandomProject } from './sample.ts';
import { fileAt } from './stored.ts';

let root: string;
/** Two files of a task. */
let first: string;
let second: string;

const AT = 1_700_000_000;
function putAt(place: string, text: string, at: number): void {
  put(root, place, text);
  utimesSync(join(root, place), at, at);
}

beforeEach(() => {
  ({ root } = new RandomProject(1));
  const files = [{ path: 'files/a.txt' }, { path: 'files/b.txt' }];
  const { place } = fill(root, (all) => all.record({ ...taskNamed('Whisk'), files }, { what: 'created', to: 'to-do' }));
  [first, second] = [`${place}/files/a.txt`, `${place}/files/b.txt`];
  for (const one of [first, second]) putAt(one, 'Rye', AT);
});
afterEach(() => {
  remove(root);
});

/** What the cache says is in each file after a look. */
async function known(): Promise<(string | undefined)[]> {
  const project = opened(root);
  try {
    await look(project);
    return project.ask(({ db }) => [first, second].map((place) => fileAt(db, place)?.found?.sha256));
  } finally {
    project.close();
  }
}

const now = () => [first, second].map((place) => fingerprint(join(root, place)));

const cache = () => join(root, '.glopper/cache.db');
/** Makes the cache one of another version of Glopper. */
function age(): void {
  const db = new DatabaseSync(cache());
  db.exec('pragma user_version = 1');
  db.close();
}

/** Writes something else into both files. Nobody can tell that of the first one by its size and date. */
function write(): void {
  putAt(first, 'Oat', AT);
  putAt(second, 'Oat', AT + 1);
}

test('another version of Glopper only reads the files again that have another size or date', async () => {
  const [before] = await known();
  age();
  write();
  expect(await known()).toEqual([before, now()[1]]);
});

test('what a cache from another computer says about files counts for nothing', async () => {
  await known();
  age();
  copyFileSync(cache(), join(root, 'sent.db'));
  rmSync(cache());
  renameSync(join(root, 'sent.db'), cache());
  write();
  expect(await known()).toEqual(now());
});

test('a file that no record lists any more is forgotten with another version of Glopper too', async () => {
  await known();
  age();
  rmSync(join(root, first, '../..'), { recursive: true });
  expect(await known()).toEqual([undefined, undefined]);
});
