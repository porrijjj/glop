/** Two people work on two branches, and Git puts both together. Each row has records of its own, so one merge is enough for all. */
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { ROWS } from './merge.rows.ts';
import { HOME } from './places.ts';
import * as samples from './sample.ts';
import { change } from './save.ts';

const root = samples.newProject();
const person = { NAME: 'Ann', EMAIL: 'ann@example.com' };
const env = {
  ...process.env,
  GIT_CONFIG_GLOBAL: '',
  GIT_CONFIG_NOSYSTEM: '1',
  ...Object.fromEntries(
    ['AUTHOR', 'COMMITTER'].flatMap((role) => Object.entries(person).map(([key, one]) => [`GIT_${role}_${key}`, one])),
  ),
};
const git = (...words: string[]) =>
  execFileSync('git', ['-c', 'core.autocrlf=true', '-c', 'core.safecrlf=false', ...words], { cwd: root, env });

const all = change(root, (made) => {
  made.keep(HOME, 'the project');
  return ROWS.map((row, n) => ({ row, sample: samples.addSample(root, made, `row${n}x`) }));
});
let conflicts: string[] = [];

beforeAll(() => {
  const commit = (name: string) => {
    git('add', '-A');
    git('commit', '-qm', name);
  };
  git('init', '-q', '-b', 'main');
  commit('main');
  for (const branch of ['one', 'other'] as const) {
    git('switch', '-qc', branch, 'main');
    for (const { row, sample } of all) row[branch](sample);
    commit(branch);
  }
  const merged = spawnSync('git', ['merge', '-q', '--no-edit', 'one'], { cwd: root, env, encoding: 'utf8' });
  conflicts = merged.stdout.split('\n').filter((line) => line.startsWith('CONFLICT'));
  if (conflicts.length === 0) throw new Error(`Git did not merge: ${merged.stdout}${merged.stderr}`);
}, 30_000);
afterAll(() => {
  samples.remove(root);
});

test.each(all.map(({ row, sample }) => [row.name, row, sample] as const))(
  '%s',
  (_, { conflict, after, is }, sample) => {
    const found = conflicts.filter((line) => line.includes(sample.name)).map((line) => /\((.*?)\)/u.exec(line)?.[1]);
    expect([...new Set(found)]).toEqual([conflict].filter((one) => one !== undefined));
    expect(after?.(sample)).toEqual(is);
  },
);

test('a checkout that changes line endings leaves the files of an asset as they are', () => {
  git('config', 'core.eol', 'crlf');
  const file = join(root, 'art/row0x/idea.txt');
  const before = readFileSync(file);
  rmSync(file);
  git('checkout', 'HEAD', '--', 'art/row0x/idea.txt');
  expect(readFileSync(file)).toEqual(before);
});
