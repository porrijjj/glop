/** The one file that people get works without anything beside it. */
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { build } from 'vite';
import { newProject, remove } from '#backend/files/sample.ts';
import { spawnSync } from '#backend/files/starting.ts';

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
  await build({ configFile: join(import.meta.dirname, 'vite.config.ts'), build: { outDir }, logLevel: 'error' });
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
});
