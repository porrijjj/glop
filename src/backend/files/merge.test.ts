/** Two people work on two branches, and Git puts both together. Each row has records of its own, so one merge is enough for all. */
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { COMMENTS } from './sample-merge-comments.ts';
import { ROWS } from './sample-merge-rows.ts';
import { HOME, MADE } from './places.ts';
import * as samples from './sample.ts';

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
/** Nothing here has to outlast a power failure, so Git doesn't wait for the disk either. */
const SETTINGS = ['core.fsync=none', 'core.autocrlf=true', 'fastimport.unpackLimit=1'].flatMap((one) => ['-c', one]);
const git = (words: readonly string[], input = '') =>
  execFileSync('git', [...SETTINGS, ...words], { cwd: root, env, input, encoding: 'utf8' });

const textsOf = (places: readonly string[]): ReadonlyMap<string, string> =>
  new Map(places.map((place) => [place, readFileSync(join(root, place), 'utf8')]));
const dateOf = (place: string) => statSync(join(root, place)).mtimeMs;
/** Every file that Git would take, with the date of its last change. To read them all takes seconds while the computer is busy. */
function filesNow(): Map<string, number> {
  const files = readdirSync(root, { recursive: true, withFileTypes: true }).filter((one) => one.isFile());
  const all = files.map(({ parentPath, name }) => relative(root, join(parentPath, name)).replaceAll('\\', '/'));
  return new Map(all.filter((place) => !place.startsWith(`${MADE}/`)).map((place) => [place, dateOf(place)]));
}

const data = (text: string) => `data ${Buffer.byteLength(text)}\n${text}\n`;
/** What to tell Git. It takes in all commits at once, since it would take seconds to save each file on its own. */
const commit = (branch: string, files: ReadonlyMap<string, string>, begin = '') =>
  `commit refs/heads/${branch}\ncommitter Ann <ann@example.com> now\n${data(branch)}${begin}` +
  Array.from(files, ([place, text]) => `M 644 inline ${place}\n${data(text)}`).join('');

/** The order of what two people did follows from their clocks, so each has one that is set here, the other's a minute later. */
const START = Date.now();
const CLOCKS = { one: START + 60_000, other: START + 120_000 };
vi.useFakeTimers({ toFake: ['Date'], now: START });

samples.addProject(root);
const all = samples.fill(root, (made) => {
  made.keep(HOME, 'the project');
  return [...ROWS, ...COMMENTS].map((row, n) => ({ row, sample: samples.addSample(root, made, `row${n}x`) }));
});
let conflicts: string[] = [];
let merged: samples.Project;

beforeAll(async () => {
  const main = filesNow();
  const texts = textsOf([...main.keys()]);
  const work = async (branch: 'one' | 'other') => {
    vi.setSystemTime(CLOCKS[branch]);
    for (const { row, sample } of all) await row[branch](sample);
    const now = filesNow();
    const changed = [...now.keys()].filter((place) => now.get(place) !== main.get(place));
    const gone = [...main.keys()].filter((place) => !now.has(place));
    const begin = `from refs/heads/main\n${gone.map((place) => `D ${place}\n`).join('')}`;
    return { changed, gone, commit: commit(branch, textsOf(changed), begin) };
  };
  const one = await work('one');
  for (const place of one.changed) rmSync(join(root, place));
  for (const place of [...one.changed, ...one.gone].filter((each) => main.has(each))) {
    samples.put(root, place, texts.get(place) ?? '');
    main.set(place, dateOf(place));
  }
  const commits = [commit('main', texts), one.commit, (await work('other')).commit];
  git(['init', '-q', '-b', 'other']);
  git(['fast-import', '--quiet', '--date-format=now'], commits.join(''));
  git(['reset', '-q']);
  const words = [...SETTINGS, 'merge', '-q', '--no-edit', 'one'];
  const merge = spawnSync('git', words, { cwd: root, env, encoding: 'utf8' }); // which ends with 1 after a conflict
  conflicts = merge.stdout.split('\n').filter((line) => line.startsWith('CONFLICT'));
  if (conflicts.length === 0) throw new Error(`Git did not merge: ${merge.stdout}${merge.stderr}`);
  merged = samples.lookAt(root);
}, 60_000);
afterAll(() => {
  vi.useRealTimers();
  samples.remove(root);
});

test.each(all.map(({ row, sample }) => [row.name, row, sample] as const))(
  '%s',
  (_, { conflict, after, is }, sample) => {
    const found = conflicts.filter((line) => line.includes(sample.name)).map((line) => /\((.*?)\)/u.exec(line)?.[1]);
    expect([...new Set(found)]).toEqual([conflict].filter((one) => one !== undefined));
    expect(after?.({ ...sample, merged })).toEqual(is);
  },
);

test('a checkout that changes line endings leaves the files of an asset as they are', () => {
  git(['config', 'core.eol', 'crlf']);
  const file = join(root, 'art/row0x/idea.txt');
  const before = readFileSync(file);
  rmSync(file);
  git(['checkout', 'HEAD', '--', 'art/row0x/idea.txt']);
  expect(readFileSync(file)).toEqual(before);
});
