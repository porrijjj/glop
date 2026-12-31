import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import type { Change } from './change.ts';
import { Fingerprints } from './fingerprints.ts';
import { Unread } from './worked-out.ts';
import { changeAlone } from './sample-change.ts';
import { addProject, fingerprint, newProject, put, remove } from './sample.ts';

const [root, elsewhere] = [newProject(), newProject()];
beforeAll(() => {
  addProject(root);
});
afterAll(() => {
  remove(root);
  remove(elsewhere);
});

test.each([
  ['in the project', 'art/in', root, 'cakes/cream.txt', 'cakes/cream.txt'],
  ['elsewhere on this computer', 'art/out', elsewhere, 'cream.txt', join(elsewhere, 'cream.txt')],
])('nothing is saved, and nothing refused, before large files %s are read', async (_, into, folder, place, file) => {
  put(folder, place, 'cream');
  const fingerprints = new Fingerprints(0);
  const marks: string[] = [];
  const changing = (work: (all: Change) => unknown) => changeAlone(root, work, fingerprints);
  const copy = () =>
    changing((all) => {
      marks.push(all.fingerprint(file));
      return all.copy(file, into);
    });
  const refuse = () =>
    changing((all) => {
      throw new Error(`Not ${all.fingerprint(file)}`);
    });
  await expect(copy).rejects.toThrow(Unread);
  await expect(refuse).rejects.toThrow(Unread);
  await fingerprints.read();
  put(folder, place, 'whipped cream');
  await expect(copy).rejects.toThrow(Unread); // it isn't the one that was read
  expect(existsSync(join(root, into))).toBe(false);
  await fingerprints.read();
  const now = fingerprint(join(folder, place));
  expect(await copy()).toBe(`${into}/cream.txt`);
  expect([...new Set(marks)]).toEqual(['', now]);
  await expect(refuse).rejects.toThrow(`Not ${now}`);
});
