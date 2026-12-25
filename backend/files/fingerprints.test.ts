import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { Fingerprints } from './fingerprints.ts';
import { fingerprint } from './ids.ts';
import { addProject, newProject, put, remove } from './sample.ts';
import { change, Unread } from './save.ts';

const root = newProject();
const cream = join(root, 'elsewhere/cream.txt');
beforeAll(() => {
  addProject(root);
  put(root, 'elsewhere/cream.txt', 'cream');
});
afterAll(() => {
  remove(root);
});

test('nothing is saved, and nothing refused, before the large files of a change are read', async () => {
  const fingerprints = new Fingerprints(0);
  const marks: string[] = [];
  const copy = () =>
    change(
      root,
      (all) => {
        marks.push(all.fingerprint(cream));
        return all.copy(cream, 'art/lantern');
      },
      { fingerprints },
    );
  expect(copy).toThrow(Unread);
  const refuse = () =>
    change(
      root,
      (all) => {
        throw new Error(`Not ${all.fingerprint(cream)}`);
      },
      { fingerprints },
    );
  expect(refuse).toThrow(Unread);
  expect(existsSync(join(root, 'art/lantern'))).toBe(false);
  await fingerprints.read();
  expect(copy()).toBe('art/lantern/cream.txt');
  expect(marks).toEqual(['', fingerprint(cream)]);
  expect(refuse).toThrow(`Not ${fingerprint(cream)}`);
});
