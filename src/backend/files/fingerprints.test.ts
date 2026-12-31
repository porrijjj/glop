import fs, { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, onTestFinished, test, vi } from 'vitest';
import type { Change } from './change.ts';
import { Fingerprints } from './fingerprints.ts';
import { Unread } from './worked-out.ts';
import { changeAlone } from './sample-change.ts';
import { addProject, fingerprint, newProject, put, remove } from './sample.ts';

const COPIES = '.glopper/copies';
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
  await expect(copy).rejects.toThrow(Unread); // it isn't copied yet
  const copying = fingerprints.read();
  await changeAlone(root, (all) => {
    all.make(`${into}.txt`, 'Bake'); // nobody waits for that
  });
  await copying;
  expect(await copy()).toBe(`${into}/cream.txt`);
  expect(readFileSync(join(root, into, 'cream.txt'), 'utf8')).toBe('whipped cream');
  expect([...new Set(marks)]).toEqual(['', now]);
  await expect(refuse).rejects.toThrow(`Not ${now}`);
  await fingerprints.end();
  expect(readdirSync(join(root, COPIES))).toEqual([]);
});

test('a large copy that another program has open for a moment is saved all the same', async () => {
  put(root, 'cakes/glaze.txt', 'glaze');
  const fingerprints = new Fingerprints(0);
  const copy = () => changeAlone(root, (all) => all.copy('cakes/glaze.txt', 'art/glaze'), fingerprints);
  await expect(copy).rejects.toThrow(Unread);
  await fingerprints.read();
  await expect(copy).rejects.toThrow(Unread);
  await fingerprints.read();
  const moves = vi.spyOn(fs, 'renameSync').mockImplementationOnce(() => {
    throw Object.assign(new Error('busy'), { code: 'EBUSY' });
  });
  syncBuiltinESMExports(); // for everything that imported it by name
  onTestFinished(() => {
    moves.mockRestore();
    syncBuiltinESMExports();
  });
  expect(await copy()).toBe('art/glaze/glaze.txt');
  await fingerprints.end();
});

test('nothing is left of a large copy that nobody could finish or that no change took', async () => {
  const file = join(elsewhere, 'icing.txt');
  const fingerprints = new Fingerprints(0);
  const copy = () => changeAlone(root, (all) => all.copy(file, 'art/icing'), fingerprints);
  writeFileSync(file, 'icing');
  await expect(copy).rejects.toThrow(Unread);
  await fingerprints.read();
  await expect(copy).rejects.toThrow(Unread);
  remove(file);
  await expect(fingerprints.read()).rejects.toThrow('Nothing was saved because icing.txt cannot be read');
  writeFileSync(file, 'other icing');
  await expect(copy).rejects.toThrow(Unread);
  await fingerprints.read();
  await expect(copy).rejects.toThrow(Unread);
  await fingerprints.read();
  await fingerprints.end();
  expect(readdirSync(join(root, COPIES))).toEqual([]);
  expect(existsSync(join(root, 'art/icing'))).toBe(false);
});
