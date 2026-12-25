/** The one file that people get works without anything beside it. */
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { build } from 'vite';
import { newProject, remove } from '#backend/files/sample.ts';
import { spawnSync } from '#backend/files/starting.ts';
import { buildOwn } from './build-own.ts';

const folder = newProject();
const guides = join(import.meta.dirname, '../skill');
const outDir = join(folder, 'command');
const home = join(folder, 'home');
const other = join(folder, 'other');
const project = join(folder, 'project');
afterAll(() => {
  remove(folder);
});

const glop = (...argv: string[]) =>
  spawnSync(process.execPath, [join(outDir, 'glop.mjs'), ...argv], {
    cwd: project,
    env: { ...process.env, HOME: other, USERPROFILE: other, GLOP_HOME: home },
    encoding: 'utf8',
  });

test('the built command works by itself, with its guides and the types of files', async () => {
  await Promise.all([
    build({ configFile: join(import.meta.dirname, 'vite.config.ts'), build: { outDir }, logLevel: 'error' }),
    buildOwn(join(folder, 'extensions')), // where it finds them
  ]);
  for (const one of [home, other, project]) mkdirSync(one);
  writeFileSync(join(project, 'dough.md'), '# Dough');
  glop('init', 'Bakery');
  glop('add', 'task', 'Bake bread', '--requested-by', 'Ann');
  glop('comment', 'bake bread', 'This one rose.', '--files', 'dough.md', '--by', 'Ann');
  const { stdout } = glop('find', '--tab', 'bake bread/activity', '--json');
  expect(stdout).toContain('This one rose.');
  expect(stdout).toContain('"type": "markdown"');
  const guide = glop('guide');
  expect(guide.stdout).toContain(`The other files it names are in ${outDir}`);
  expect(readdirSync(outDir).toSorted()).toEqual(['glop.mjs', ...readdirSync(guides)].toSorted());
  for (const shows of ['--help', '--version', 'choices', 'extensions']) expect(glop(shows).status).toBe(0);
  expect(glop('show', 'bake bread').stdout).toContain('Bake bread');
  expect(readdirSync(home)).toEqual([]); // since nobody has set glop up
  expect(glop('you', 'Ann').stdout).toContain(`Agents find the skill glop in ${home}`);
  expect(readdirSync(home).toSorted()).toEqual(['.agents', '.claude', '.glop']);
  expect(readdirSync(other)).toEqual([]);
  glop('install', join(import.meta.dirname, '../example/extensions/flags'));
  writeFileSync(join(project, 'pier.flag.json'), '{ "stripes": ["navy"] }');
  glop('comment', 'bake bread', 'And a flag.', '--files', 'pier.flag.json', '--by', 'Ann');
  expect(glop('find', '--tab', 'bake bread/activity', '--json').stdout).toContain('"type": "flag"');
  expect(glop('extensions').stdout).not.toMatch(/File type|can't be used/u); // it runs the code of each
  remove(join(folder, 'extensions'));
  const without = glop('find', '--tab', 'bake bread/activity', '--json');
  expect(without.stdout).toContain('"type": null'); // the page says that it can't show such a file
});
