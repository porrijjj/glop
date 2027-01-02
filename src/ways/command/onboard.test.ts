import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { finding } from '#backend/calls/installed.ts';
import { EXTENSION, newProject, put, putProject, remove, OURS } from '#backend/calls/sample.ts';
import { command } from '#ways/command.ts';
import { putBasics, TERMINAL } from './sample.ts';

const BAKE = { id: 'bake', name: 'Bake cakes', about: 'When you bake.', file: 'bake.md' };
let [home, folder, built, onboarding, bakery] = ['', '', '', '', ''];
let own: ReturnType<typeof putBasics> = [];
beforeEach(() => {
  [home, folder, built, onboarding, bakery] = [newProject(), newProject(), newProject(), newProject(), newProject()];
  own = putBasics(built);
  put(built, 'basics/onboarding.md', 'Give everybody a broom.');
  put(onboarding, 'onboarding.md', 'Welcome.');
  put(folder, 'extension.json', JSON.stringify({ ...EXTENSION, guides: [BAKE] }));
  put(folder, 'bake.md', 'Bake it.');
  put(folder, 'onboarding.md', 'Every bakery needs a baker.');
});
afterEach(() => {
  [home, folder, built, onboarding, bakery].forEach(remove);
});

const runIn = async (at: string, ...argv: string[]) =>
  (await command(argv, { ...TERMINAL, home, folder: at, own, onboarding }, finding(home, own))).text;
const there = (...argv: string[]) => runIn(bakery, ...argv);
/** What those of Glopper say. Every new project gets Tasks, and with Cakes also Assets, which that needs. */
const [OF_ASSETS, OF_TASKS] = OURS.map((one) => readFileSync(join(one.folder, 'onboarding.md'), 'utf8').trim());

test('somebody new reads what Glopper is, then whom they can work as, then what each extension of the project says', async () => {
  const first = 'Welcome.\n\n---\n\nGive everybody a broom.';
  expect(await runIn(home, 'onboard')).toBe(first);
  await there('you', 'Ann');
  await there('init', 'Bakery');
  expect(await runIn(home, 'install', folder)).not.toContain('onboard'); // which says nothing of it without a project
  expect(await there('onboard')).toBe(`${first}\n\n---\n\n${OF_TASKS}`);

  expect(await there('install', folder)).toMatch(/\nRun glopper onboard to see what they add$/u);
  const cleaner = ['add', 'user', 'Cleaner', '--user-type', 'agent', '--guides', 'tidy', '--description', 'Sweeps.'];
  expect(await there(...cleaner)).toMatch(
    / Cleaner \(User.*\nAdded Cleaner\. Run glopper guide --by Cleaner to start$/u,
  );
  expect(await there('add', 'user', 'Theo', '--user-type', 'person')).not.toContain('Theo to start'); // nobody else works as a person
  const needs = /^Notice: Nobody on the team has a guide from Cakes yet\./u;
  expect(await there('guide')).toMatch(needs);
  expect(await there('onboard')).toBe(
    [
      'Welcome.',
      'Agents, choose the user for your role:\n\n- `Cleaner`: Sweeps.',
      'People on the team:\n\n- `Theo`',
      'Give everybody a broom.',
      OF_TASKS,
      OF_ASSETS,
      'Every bakery needs a baker.',
    ].join('\n\n---\n\n'),
  );
  await there('add', 'user', 'Baker', '--user-type', 'agent', '--guides', 'Bake cakes');
  expect(await there('guide')).not.toMatch(needs);

  remove(join(folder, 'extension.json'));
  await there('uninstall', 'cakes');
  expect(await there('onboard')).toMatch(/Give everybody a broom\.[^]*Notice: Extension cakes is not installed/u);
});

test('an extension that every project has is read once, also when a project lists it', async () => {
  putProject(bakery, { extensions: [{ id: 'basics', version: '0.0.0' }] });
  expect(await there('onboard')).toBe('Welcome.\n\n---\n\nGive everybody a broom.');
});

test('a person who was put on the team already is told how to go on as that user, and is never there twice', async () => {
  await there('init', 'Bakery');
  const [id = ''] = (await there('add', 'user', 'Ann', '--user-type', 'person')).split(' ');
  expect(await there('you', 'Ann')).toContain(`run glopper you --as ${id}.`);
  await runIn(home, 'you', 'Ann'); // where nobody can know it
  const task = ['add', 'task', 'Bake', '--requested-by', 'Ann', '--by', 'Ann'];
  expect(await there(...task)).toContain(`run glopper you --as ${id}`);
  await there('you', '--as', id);
  expect(await there(...task)).toContain(' Bake (Task');
  expect((await there('onboard')).match(/`Ann`/gu)).toHaveLength(1);
});

test('one extension is shown with all that it adds, by its ID or its name', async () => {
  await there('init', 'Bakery');
  await there('install', folder);
  const shown = await there('extensions', 'cakes');
  expect(shown).toMatch(
    /^Cakes [^\n]*, in this project\n[^]*\nTypes\n {2}\S[^]*\nValidations\n {2}\S[^]*\nTools\n {2}mixer: [^]*\nGuides\n {2}glopper guide cakes\/bake: When you bake\.$/u,
  );
  expect(await there('extensions', 'Cakes')).toBe(shown);
  expect(await there('extensions', 'basics')).toMatch(/^Basics [^\n]*\(built-in\)\n/u);
  expect(await there('extensions', 'pies')).toBe('pies is not an extension. Use Cakes, Assets, Tasks, Basics');
});
