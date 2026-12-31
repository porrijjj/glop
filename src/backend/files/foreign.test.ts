/** A project from somebody else can bring anything. Only looking at it must neither start a program nor change what is outside. */
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, copyFileSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { projectAround } from './around.ts';
import { Disk } from '#backend/storage/disk/disk.ts';
import { fingerprint } from './read-on-computer.ts';
import { MADE, PROJECT } from './places.ts';
import { changeAlone } from './sample-change.ts';
import { addProject, addUser, linkOut, newProject, put, remove } from './sample.ts';

let root: string;
let outside: string;
beforeEach(() => {
  root = newProject();
  addProject(root);
  outside = linkOut(root, 'out');
});
afterEach(() => {
  remove(root);
  remove(outside);
});

const { SystemRoot = '' } = process.env;
const isWindows = process.platform === 'win32'; // no other system looks in the current folder
test.runIf(isWindows)('no program that it brings is started instead of the real one', () => {
  copyFileSync(join(SystemRoot, 'System32/hostname.exe'), join(root, 'oven.exe'));
  const program = `
    const { spawnSync } = await import(${JSON.stringify(import.meta.resolve('./starting.ts'))});
    console.log(spawnSync('oven').error?.code);`;
  const env = { SystemRoot }; // without what the shell of whoever runs this may say about it
  const words = ['--input-type=module', '-e', program];
  expect(spawnSync(process.execPath, words, { cwd: root, env, encoding: 'utf8' }).stdout.trim()).toBe('ENOENT');
});

/** Another checkout of its repo, which says where Git finds what both share. */
function checkout(shared: string): string {
  const copy = join(root, 'copies/oven');
  const git = join(root, '.git/worktrees/oven');
  execFileSync('git', ['init', '-q', root]);
  execFileSync('git', ['-C', root, 'add', PROJECT]);
  put(git, 'commondir', `${shared}\n`);
  put(git, 'HEAD', 'ref: refs/heads/oven\n');
  copyFileSync(join(root, '.git/index'), join(git, 'index'));
  put(copy, '.git', `gitdir: ${git}\n`);
  addProject(copy);
  return copy;
}
const set = (...lines: string[]) => {
  appendFileSync(join(root, '.git/config'), ['[core]', ...lines, ''].join('\n'));
};

test('the settings of its repo start no program and lead to no file outside', () => {
  const copy = checkout('../..');
  put(outside, 'all.txt', '*\n');
  set('fsmonitor = "echo > started; false"', `excludesFile = ${join(outside, 'all.txt').replaceAll('\\', '/')}`);
  const [here, there] = [join(copy, 'bakery'), join(root, 'bakery')];
  addProject(here);
  addProject(there);
  expect(projectAround(here)).toBe(there);
  expect(existsSync(join(here, 'started'))).toBe(false);
  put(copy, '.gitignore', 'bakery/\n');
  set(`worktree = ${outside.replaceAll('\\', '/')}`); // where Git would not find this file
  expect(projectAround(here)).toBe(here);
});

test('a checkout that names another repo than the one it is in is only a folder', () => {
  const copy = checkout(outside);
  expect(projectAround(copy)).toBe(copy);
});

test('a file outside of it, or one of Git or Glopper, counts as not there, however somebody names it', async () => {
  const named = ['.git/config', `${MADE}/own.txt`, `../${basename(outside)}/secret.txt`, 'out/secret.txt', 'cream.txt'];
  for (const place of ['.git/config', `${MADE}/own.txt`, 'cream.txt']) put(root, place, 'Cream');
  expect([...(await new Disk(root).listed(named)).keys()]).toEqual(['cream.txt']);
});

const noted = (row: object) => JSON.stringify([{ ...row, sha256: fingerprint(join(outside, 'secret.txt')) }]);
test.each([
  ['leads out of it', () => noted({ place: `../${basename(outside)}/secret.txt`, draft: '0.new' })],
  ['leads out through a link', () => noted({ place: 'out/secret.txt', draft: '0.new' })],
  ['moves a file from outside', () => noted({ place: 'copy.txt', draft: '0.new', old: '../../out/secret.txt' })],
  ['nobody can read', () => 'cut'],
])('a note about a stopped change that %s is refused', async (_, note) => {
  put(root, 'copy.txt', 'Hidden');
  put(root, `${MADE}/saving/note.json`, note());
  await expect(new Disk(root).settle()).rejects.toThrow('Delete that folder');
  expect(readdirSync(outside)).toEqual(['secret.txt']);
});

test('nothing is saved through a link that leads out of it', async () => {
  rmSync(join(root, 'glopper/team'), { recursive: true, force: true });
  const behind = linkOut(root, 'glopper/team');
  const save = () =>
    changeAlone(root, (all) => {
      addUser(all, 'Bo');
    });
  await expect(save).rejects.toThrow('is outside the project');
  expect(readdirSync(behind)).toEqual(['secret.txt']);
  remove(behind);
});
