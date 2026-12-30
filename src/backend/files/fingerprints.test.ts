import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { Fingerprints } from './fingerprints.ts';
import { Unread } from './worked-out.ts';
import { fingerprint } from './ids.ts';
import { changeAlone } from './sample-change.ts';
import { addProject, newProject, put, remove } from './sample.ts';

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
    changeAlone(
      root,
      (all) => {
        marks.push(all.fingerprint(cream));
        return all.copy(cream, 'art/lantern');
      },
      fingerprints,
    );
  await expect(copy).rejects.toThrow(Unread);
  const refuse = () =>
    changeAlone(
      root,
      (all) => {
        throw new Error(`Not ${all.fingerprint(cream)}`);
      },
      fingerprints,
    );
  await expect(refuse).rejects.toThrow(Unread);
  expect(existsSync(join(root, 'art/lantern'))).toBe(false);
  await fingerprints.read();
  expect(await copy()).toBe('art/lantern/cream.txt');
  expect([...new Set(marks)]).toEqual(['', fingerprint(cream)]);
  await expect(refuse).rejects.toThrow(`Not ${fingerprint(cream)}`);
});
