import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, expect, onTestFinished, test } from 'vitest';
import { Here } from '#backend/calls/here.ts';
import { bakery, INSTALLED, newProject, put, putProject, remove } from '#backend/calls/sample.ts';
import { command } from '#ways/command.ts';

const { root, end } = bakery();
afterAll(end);
const programs = { page: '', start: () => Promise.resolve(), browse: () => Promise.resolve(false) };
const terminal = {
  home: root,
  env: { GLOPPER_BY: 'Ann' },
  input: () => '',
  tell: () => {},
  get: () => Promise.reject(new Error('Nothing here needs the internet')),
  run: () => Promise.reject(new Error('Nothing here starts a program')),
  watch: () => Promise.reject(new Error('Nothing here starts a program')),
  programs,
  guides: '',
  own: [],
};

test.each([
  ['"edition": 1', 'was saved with an older version of Glopper'],
  ['"glopper": "0.0.0"', 'was saved with an older version of Glopper'],
  ['"edition": 900', 'requires a newer version of Glopper. Update Glopper'],
])('nothing is ever written in a project that says %s, and the others work', async (says, why) => {
  const folder = newProject();
  putProject(folder, { name: 'Other' });
  const file = join(folder, 'glopper/project.json');
  const before = readFileSync(file, 'utf8').replace(/"edition": \d+/u, says);
  writeFileSync(file, before);
  const both = [
    { id: 'other', folder },
    { id: 'bakery', folder: root },
  ];
  const here = new Here(both, INSTALLED, root);
  onTestFinished(() => {
    here.close();
    remove(folder);
  });
  const run = async (...argv: string[]) => (await command(argv, { ...terminal, folder }, INSTALLED)).text;
  expect(await run('project')).toContain(why);
  expect(await run('add', 'task', 'Buy plums', '--requested-by', 'Ann')).toContain(why);
  expect(await run('install', 'cakes')).toContain(why);
  expect(await run('init')).toContain('already exists');
  await expect(here.look('other')).rejects.toThrow(why);
  expect((await here.all()).map(({ name }) => name)).toEqual(['Other', 'Bakery']);
  expect(await here.ask('bakery', ({ setup }) => setup.name)).toBe('Bakery');
  expect(readdirSync(folder, { recursive: true })).toEqual(['glopper', join('glopper', 'project.json')]);
  expect(readFileSync(file, 'utf8')).toBe(before);
});

test('the guide says that in one sentence too, and nothing of each user on the team', async () => {
  const [folder, guides] = [newProject(), newProject()];
  onTestFinished(() => [folder, guides].forEach(remove));
  put(folder, 'glopper/project.json', '{"edition": 900}');
  for (const id of ['ann-2222222222', 'zoe-3333333333']) put(folder, `glopper/team/${id}.json`, '{"format": 900}');
  put(guides, 'start.md', 'Start here.');
  for (const env of [terminal.env, {}])
    expect((await command(['guide'], { ...terminal, env, folder, guides }, INSTALLED)).text).toMatch(
      /^Notice: This project requires a newer version of Glopper[^\n]*\n\n---\n\nStart here\./u,
    );
});
