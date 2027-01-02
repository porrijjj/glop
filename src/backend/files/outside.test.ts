/** What a project calls files that lie outside of it. */
import { join, parse } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { otherFile, outsideFile } from '#backend/rules/files.ts';
import { folderFor, Outside } from './outside.ts';
import { realPath } from './real-path.ts';
import { newProject, remove, write } from './sample-on-disk.ts';

const { root: drive } = parse(process.cwd());
const at = (...names: readonly string[]) => join(drive, ...names);
const studio = realPath(newProject());
afterAll(() => remove(studio));

const AROUND = { root: at('Studio', 'Game'), home: at('Users', 'ann') };
const IN_NONE = 'which cannot be an outside folder. Put it in a subfolder first';

test('a project has the first folder that is not on the way to it too, and never that of a person or a whole drive', () => {
  const folderOf = (...names: readonly string[]) => folderFor(at(...names), AROUND);
  expect(folderOf('Studio', 'Art', 'oak', 'color.png')).toBe(at('Studio', 'Art'));
  expect(folderOf('Users', 'ann', 'Documents', 'maps', 'sea.png')).toBe(at('Users', 'ann', 'Documents'));
  for (const names of [['color.png'], ['Studio', 'color.png'], ['Users', 'color.png'], ['Users', 'ann', 'color.png']])
    expect(() => folderOf(...names)).toThrow(IN_NONE);
});

test.runIf(process.platform === 'win32')('on another drive or computer that is the first folder there', () => {
  expect(folderFor('Q:\\Art\\oak\\color.png', AROUND)).toBe('Q:\\Art');
  expect(folderFor('\\\\harbor\\shared\\Art\\oak\\color.png', AROUND)).toBe('\\\\harbor\\shared\\Art');
  expect(() => folderFor('Q:\\color.png', AROUND)).toThrow(IN_NONE);
});

/** That of a project in this folder of `studio`, with files of these names in it. */
const outsideOf = (project: string, ...named: readonly string[]) =>
  new Outside({ root: join(studio, project), home: join(studio, 'ann'), known: [], named: () => named });
function put(...names: readonly string[]): string {
  const file = join(studio, ...names);
  write(file, names.join('/'));
  return file;
}

test('two folders with one name get two, and the one that the project means keeps its own', () => {
  const [ours, theirs] = [put('Art', 'oak', 'color.png'), put('bought', 'Art', 'oak', 'bark.png')];
  write(join(studio, 'bought', 'Game', 'readme.txt'), '');
  const both = outsideOf('Game');
  expect(both.nameOf(ours)).toBe('Art:oak/color.png');
  expect(both.all).toEqual([{ name: 'Art', folder: join(studio, 'Art') }]);
  const near = outsideOf('bought/Game', 'Art:oak/color.png', 'Art:oak/gone.png');
  expect(near.nameOf(theirs), 'nothing that the project names is in there').toBe('Art 2:oak/bark.png');
  expect(near.nameOf(put('bought', 'Art', 'sea.png'))).toBe('Art 2:sea.png');
  expect(outsideOf('Game', 'Art:oak/color.png').nameOf(put('Art', 'oak', 'bark.png'))).toBe('Art:oak/bark.png');
});

test('no name of a folder can be taken for other work or a drive, and a full path never for a folder', () => {
  const all = outsideOf('Game');
  const names = ['kp38zpscrz', 'c'].map((folder) => all.nameOf(put(folder, 'oak.png')));
  expect(names).toEqual(['kp38zpscrz 2:oak.png', 'c 2:oak.png']);
  expect(names.map((name) => [otherFile(name), all.full(name)])).toEqual([
    [undefined, join(studio, 'kp38zpscrz', 'oak.png').replaceAll('\\', '/')],
    [undefined, join(studio, 'c', 'oak.png').replaceAll('\\', '/')],
  ]);
  for (const path of ['C:/Studio/oak.png', 'c:oak.png', 'kp38zpscrz:oak.png', 'https://docks.example/a', 'art/oak.png'])
    expect(outsideFile(path)).toBeUndefined();
});

test('nothing hidden gets a name, also what a system hides in the folder of a person', () => {
  const all = outsideOf('Game');
  for (const names of [
    ['Art', '.keys', 'id.txt'],
    ['.ssh', 'id.txt'],
    ['ann', 'AppData', 'Mail', 'all.txt'],
  ])
    expect(() => all.nameOf(put(...names))).toThrow('is in a hidden folder');
  expect(all.added).toEqual([]);
});
