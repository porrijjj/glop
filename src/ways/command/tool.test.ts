import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { finding } from '#backend/calls/installed.ts';
import {
  NEEDED,
  bakery,
  EXTENSION,
  INSTALLED,
  newProject,
  OURS,
  put,
  putProject,
  remove,
  zipOf,
} from '#backend/calls/sample.ts';
import { command } from '#ways/command.ts';
import { TERMINAL } from './sample.ts';

const KNIFE = 'https://example.com/knife.zip';
const zip = zipOf({ 'bin/knife': 'Sharp.' });
const packed = { get: KNIFE, sha256: createHash('sha256').update(zip).digest('hex'), file: 'bin/knife' };
const systems = ['windows', 'mac', 'linux'].flatMap((system) => [`${system}-x64`, `${system}-arm64`]);
const PIES = {
  ...EXTENSION,
  id: 'pies',
  name: 'Pies',
  tools: [
    {
      id: 'slice',
      name: 'Slice',
      use: 'Cuts a pie.',
      stages: ['bake'],
      args: 'PIE',
      run: ['knife', 'cut', '--on', './board.txt'],
    },
    // Its name is the ID of the other one, which is still the one that this ID means
    { id: 'halve', name: 'slice', use: 'Cuts it in two.', stages: ['bake'], args: 'PIE', run: ['knife', 'halve'] },
  ],
  prepare: [{ run: ['knife', 'sharpen'], lock: 'knife.lock' }],
  programs: { knife: { version: '2.0.0', ...Object.fromEntries(systems.map((system) => [system, packed])) } },
};

let project: ReturnType<typeof bakery>;
let [home, folder] = ['', ''];
/** What was started, each with the folder it ran in. */
let started: { words: string[]; folder: string }[] = [];
let web = new Map<string, Buffer>();
let code = 0;
let told: string[] = [];
beforeEach(() => {
  project = bakery();
  [home, folder] = [newProject(), newProject()];
  started = [];
  web = new Map([[KNIFE, zip]]);
  code = 0;
  writeFileSync(join(folder, 'extension.json'), JSON.stringify(PIES));
  writeFileSync(join(folder, 'knife.lock'), 'one');
});
afterEach(() => {
  project.end();
  [home, folder].forEach(remove);
});

const terminal = {
  ...TERMINAL,
  tell: (line: string) => told.push(line),
  get: (address: string) => {
    const file = web.get(address);
    return file ? Promise.resolve(file) : Promise.reject(new Error(`${address} doesn't answer`));
  },
  run: (program: string, args: readonly string[], options: { folder: string }) => {
    started.push({ words: [basename(program), ...args], folder: options.folder });
    return Promise.resolve(code);
  },
};
const run = (...argv: string[]) => command(argv, { ...terminal, folder: project.root, home }, INSTALLED);
const commands = () => started.splice(0).map(({ words }) => words[1]);
const programs = () => {
  const all = join(home, '.glopper/programs');
  return existsSync(all) ? readdirSync(all) : [];
};
const packedAs = (version: string, other: object = {}) =>
  zipOf({ 'extension.json': JSON.stringify({ ...PIES, version, ...other }), 'knife.lock': version });

test('a tool runs where somebody is, with all they typed as it is, and is prepared again only when its lock file changes', async () => {
  await run('install', folder);
  web.clear(); // it is here now
  expect(commands()).toEqual(['sharpen']);
  [code, told] = [3, []];
  expect(await run('tool', 'slice', './board.txt', '--help')).toEqual({ isFine: false, code: 3, text: '' });
  expect(told).toEqual([]); // it said by itself what it found
  expect(started).toEqual([
    {
      words: ['knife', 'cut', '--on', expect.stringMatching(/[\\/]board\.txt$/u), './board.txt', '--help'],
      folder: project.root,
    },
  ]);
  code = 0;
  started = [];
  await command(
    ['tool', '--project', project.root, 'slice', '--project', 'pie'],
    { ...terminal, folder, home },
    INSTALLED,
  );
  expect(started.map((one) => [one.words.slice(-2), one.folder])).toEqual([[['--project', 'pie'], project.root]]);
  writeFileSync(join(folder, 'knife.lock'), 'two');
  started = [];
  await Promise.all([run('tool', 'pies/slice'), run('tool', 'slice')]);
  expect(commands()).toEqual(['sharpen', 'cut', 'cut']);
  const { prepare: _, ...without } = PIES;
  writeFileSync(join(folder, 'extension.json'), JSON.stringify(without));
  told = [];
  await run('tool', 'slice');
  await run('tool', 'slice');
  expect([commands(), told]).toEqual([['cut', 'cut'], []]);
});

test('a tool gets no file that Git LFS has not downloaded', async () => {
  await run('install', folder);
  const pointer = `version https://git-lfs.github.com/spec/v1\noid sha256:${packed.sha256}\nsize 9\n`;
  writeFileSync(join(project.root, 'pie.txt'), pointer);
  const { text } = await run('tool', 'slice', 'Cut it. '.repeat(9999), '.', 'pie.txt');
  expect(text).toBe('pie.txt has not been downloaded from Git LFS yet. Run git lfs pull first');
  expect(commands()).toEqual(['sharpen']);
});

test('while somebody works on an extension, only a tool that is wrong does not run', async () => {
  const [slice] = PIES.tools;
  const steal = { ...slice, id: 'steal', name: 'Steal', run: ['./../oven/steal'] };
  const { prepare: _, ...without } = PIES;
  writeFileSync(join(folder, 'extension.json'), JSON.stringify({ ...without, tools: [slice, steal] }));
  expect((await run('install', folder)).text).toContain(
    'use a relative path starting with ./ inside the extension folder',
  );
  expect((await run('tool', 'steal')).text).toMatch(/^Steal cannot run until this is fixed in .*\n\.\/\.\./u);
  expect(started).toEqual([]);
  await run('tool', 'slice');
  expect(commands()).toEqual(['cut']);
});

test('nothing of a program is used when it is another one than the extension says', async () => {
  web.set(KNIFE, zipOf({ 'bin/knife': 'Blunt.' }));
  const at = join(folder, 'pies.zip');
  writeFileSync(at, packedAs('1.0.0'));
  expect((await run('install', at)).text).toMatch(
    /Installed Pies 1\.0\.0 \(pies\)[^]*Tools unavailable: .* did not match the expected knife/u,
  );
  expect((await run('tool', 'slice')).text).toContain('did not match the expected knife');
  expect([programs(), started]).toEqual([[], []]);
  web.set(KNIFE, zip);
  await run('tool', 'slice');
  expect(commands()).toEqual(['sharpen', 'cut']);
});

test('an extension that can be used stays when the tools of the next one can not be prepared', async () => {
  const at = join(folder, 'pies.zip');
  writeFileSync(at, packedAs('1.0.0'));
  await run('install', at);
  writeFileSync(at, packedAs('1.1.0'));
  code = 1;
  expect((await run('install', at)).text).toContain('The previous version was kept');
  const extensions = await command(['extensions'], { ...terminal, folder: project.root, home }, finding(home, OURS));
  expect(extensions.text).toContain('Pies 1.0.0');
});

test('a project has tools too, prepared once in each copy of it', async () => {
  const { tools, prepare, programs: needs } = PIES;
  const says = { format: 2, tools: [{ ...tools[0], stages: ['pies/burn'] }], prepare, programs: needs };
  put(project.root, 'glopper/tools.json', JSON.stringify(says));
  put(project.root, 'glopper/knife.lock', 'one');
  const inside = join(project.root, 'glopper');
  expect((await run('tool', 'slice', 'pie')).code).toBe(0);
  expect(started).toEqual([
    { words: ['knife', 'sharpen'], folder: inside },
    { words: ['knife', 'cut', '--on', join(inside, 'board.txt'), 'pie'], folder: project.root },
  ]);
  started = [];
  await run('tool', 'project.tools/slice');
  expect(commands()).toEqual(['cut']);

  // By hand it runs whatever is wrong with its stages, and says so
  await run('install', folder);
  [started, told] = [[], []];
  expect((await run('tool', 'slice')).text).toContain('Use project.tools/slice or pies/slice');
  putProject(project.root, { extensions: [...NEEDED, { id: 'pies', version: '1.0.0', from: KNIFE }] });
  await run('tool', 'project.tools/slice');
  expect(commands()).toEqual(['cut']);
  expect(told[0]).toMatch(/^Notice: glopper\/tools\.json: Slice: unknown stage pies\/burn/u);
});

test('a tool of a project never starts what a link leads to', async () => {
  const slice = { ...PIES.tools[0], run: ['./tools/out/slice'], stages: ['pies/bake'] };
  put(project.root, 'glopper/tools.json', JSON.stringify({ format: 2, tools: [slice] }));
  mkdirSync(join(project.root, 'glopper/tools'));
  symlinkSync(folder, join(project.root, 'glopper/tools/out'), 'junction');
  expect((await run('tool', 'slice')).text).toContain('./tools/out/slice: glopper/tools/out is a symbolic link');
  expect(started).toEqual([]);
});

test('an extension that lies in a project is never started', async () => {
  writeFileSync(join(project.root, 'extension.json'), JSON.stringify(PIES));
  writeFileSync(join(project.root, 'knife.lock'), 'one');
  putProject(project.root, { extensions: [...NEEDED, { id: 'pies', version: '1.0.0', from: KNIFE }] });
  expect((await run('tool', 'slice')).text).toContain('slice is not a tool. No tools are installed');
  await run('project');
  expect([programs(), started]).toEqual([[], []]);
});
