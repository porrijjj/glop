/** The one file that people get works without anything beside it. */
import { once } from 'node:events';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { build } from 'vite';
import { newProject, remove } from '#backend/files/sample.ts';
import { spawn } from '#backend/files/starting.ts';
import { buildOwn } from './build-own.ts';

const folder = newProject();
const guides = join(import.meta.dirname, '../docs/guides');
const outDir = join(folder, 'command');
const home = join(folder, 'home');
const other = join(folder, 'other');
const project = join(folder, 'project');
afterAll(() => {
  remove(folder);
});

/** What it saves here doesn't have to outlast a power failure. */
const NODE_OPTIONS = `--import ${import.meta.resolve('#backend/files/no-disk-waits.ts')}`;
async function glopper(...argv: string[]) {
  const child = spawn(process.execPath, [join(outDir, 'glopper.mjs'), ...argv], {
    cwd: project,
    env: { ...process.env, NODE_OPTIONS, HOME: other, USERPROFILE: other, GLOPPER_HOME: home },
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  const [parts] = await Promise.all([child.stdout.setEncoding('utf8').toArray(), once(child, 'close')]);
  return { stdout: parts.join(''), status: child.exitCode };
}

test('the built command works by itself, with its guides and the types of files', async () => {
  await Promise.all([
    build({ configFile: join(import.meta.dirname, 'vite.config.ts'), build: { outDir }, logLevel: 'error' }),
    buildOwn(join(folder, 'extensions')), // where it finds them
  ]);
  for (const one of [home, other, project]) mkdirSync(one);
  writeFileSync(join(project, 'dough.md'), '# Dough');
  await glopper('init', 'Bakery');
  await glopper('add', 'task', 'Bake bread', '--requested-by', 'Ann');
  await glopper('comment', 'bake bread', 'This one rose.', '--files', 'dough.md', '--by', 'Ann');
  const activity = ['find', '--tab', 'bake bread/activity', '--json'];
  const [found, guide, shown, ...others] = await Promise.all([
    glopper(...activity),
    glopper('guide', 'making'),
    glopper('show', 'bake bread'),
    ...['--help', '--version', 'choices'].map((shows) => glopper(shows)),
  ]);
  expect(found.stdout).toContain('This one rose.');
  expect(found.stdout).toContain('"type": "markdown"');
  expect(guide.stdout).toContain('# Making work with stages');
  expect(shown.stdout).toContain('Bake bread');
  expect(others.map(({ status }) => status)).toEqual([0, 0, 0]);
  expect(readdirSync(outDir).toSorted()).toEqual(['glopper.mjs', ...readdirSync(guides)].toSorted());
  expect(readdirSync(home)).toEqual(['.glopper']); // it knows the project, and nobody has set Glopper up
  expect((await glopper('you', 'Ann')).stdout).toContain(`Installed agent skill glopper in ${home}`);
  expect(readdirSync(home).toSorted()).toEqual(['.agents', '.claude', '.glopper']);
  expect(readdirSync(other)).toEqual([]);
  await glopper('install', join(import.meta.dirname, '../example/extensions/flags'));
  writeFileSync(join(project, 'pier.flag.json'), '{ "stripes": ["navy"] }');
  await glopper('comment', 'bake bread', 'And a flag.', '--files', 'pier.flag.json', '--by', 'Ann');
  const [flag, extensions] = await Promise.all([glopper(...activity), glopper('extensions')]);
  expect(flag.stdout).toContain('"type": "flags/flag"');
  expect(extensions.status).toBe(0);
  expect(extensions.stdout).not.toMatch(/File type|cannot be loaded/u); // it runs the code of each
  remove(join(folder, 'extensions'));
  const without = await glopper(...activity);
  expect(without.stdout).toContain('"type": null'); // the page says that it can't show such a file
}, 60_000);
