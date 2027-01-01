import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, onTestFinished, test } from 'vitest';
import { finding } from '#backend/calls/installed.ts';
import { EXTENSION, newProject, put, remove } from '#backend/calls/sample.ts';
import { command } from '#ways/command.ts';
import { putBasics, TERMINAL } from './sample.ts';

const BAKE = { id: 'bake', name: 'Bake cakes', about: 'Bake "round" cakes: all.', file: 'guides/a.md' };
let [home, folder, built] = ['', '', ''];
let own: ReturnType<typeof putBasics> = [];
beforeEach(() => {
  [home, folder, built] = [newProject(), newProject(), newProject()];
  own = putBasics(built);
  put(
    folder,
    'extension.json',
    JSON.stringify({
      ...EXTENSION,
      guides: [BAKE, { ...BAKE, id: 'judge', name: 'Judge cakes', about: 'When you judge.' }],
    }),
  );
  put(folder, 'guides/a.md', 'Bake it.');
});
afterEach(() => {
  [home, folder, built].forEach(remove);
});

const runIn = async (at: string, env: Record<string, string>, ...argv: string[]) =>
  (await command(argv, { ...TERMINAL, home, folder: at, env, own }, finding(home, own))).text;
const run = (...argv: string[]) => runIn(home, {}, ...argv);
/** What the skill of its first guide is called. */
const NAME = `glopper-${EXTENSION.id}-bake`;
const JUDGE = `glopper-${EXTENSION.id}-judge`;
const skill = (place: string) => join(home, place, 'skills', NAME);

test('an agent finds the guides of an extension as long as that is installed', async () => {
  expect(await run('install', folder)).toContain(`Installed agent skills glopper, ${NAME}, ${JUDGE} in `);
  expect(await run('install', folder)).not.toContain('agent skill'); // since nothing is new
  const said = readFileSync(join(skill('.claude'), 'SKILL.md'), 'utf8');
  expect(said).toContain(`---\nname: ${NAME}\ndescription: "Bake \\"round\\" cakes: all."\n---\n`);
  expect(readFileSync(join(skill('.agents'), 'SKILL.md'), 'utf8')).toBe(said);
  expect(await run('guide', 'cakes/bake')).toMatch(/^Bake it\.\n\nReferenced files are in .*guides$/u);
  expect(await run('guide', 'bake cakes')).toBe(await run('guide', 'cakes/bake'));
  expect(await run('guide', 'cakes')).toMatch(/is not a guide.*Judge cakes/u);
  expect(await run('guide')).toMatch(
    /^Start here\.[^]*glopper guide cakes\/bake`: Bake "round"[^]*cakes\/judge`: When/u,
  );
  const list = readFileSync(join(home, '.glopper/extensions.json'), 'utf8');
  put(home, '.glopper/extensions.json', '{"format": 2}');
  expect(await run('guide')).toMatch(/^Start here\.[^]*extensions\.json: requires a newer/u);
  put(home, '.glopper/extensions.json', list);
  expect(await run('guide', 'basics/tidy')).toMatch(/^Sweep\./u);
  remove(join(home, '.agents/skills/glopper'));
  await run('uninstall', 'cakes');
  expect(readdirSync(join(home, '.claude/skills'))).toEqual(['glopper']);
  expect(readdirSync(join(home, '.agents/skills'))).toEqual([]); // what somebody deleted stays away
});

test('agents get the skill of Glopper when somebody sets it up, and it stays away once it is deleted', async () => {
  const first = join(home, '.claude/skills/glopper');
  await run('you');
  expect(existsSync(first)).toBe(false); // since nobody has said who they are
  expect(await run('you', 'Ann')).toMatch(/^You are Ann\n[^]*Installed agent skill glopper in /u);
  expect(readFileSync(join(first, 'SKILL.md'), 'utf8')).toContain('glopper guide');
  remove(first);
  expect(await run('you', 'Zoe')).not.toContain('agent skill');
  expect(existsSync(first)).toBe(false);
});

test('a skill of the same name that Glopper did not write stays as it is', async () => {
  put(skill('.claude'), 'SKILL.md', 'Mine');
  expect(await run('install', folder)).toContain(`${NAME} because it was not created by Glopper`);
  await run('uninstall', 'cakes');
  expect(readFileSync(join(skill('.claude'), 'SKILL.md'), 'utf8')).toBe('Mine');
  expect(existsSync(skill('.agents'))).toBe(false);
});

test('an agent gets the guides it works by after its instructions, each once, and is told which one is missing', async () => {
  const bakery = newProject();
  onTestFinished(() => {
    remove(bakery);
  });
  await run('you', 'Ann');
  await runIn(bakery, {}, 'init', '--name', 'Bakery');
  await runIn(bakery, {}, 'install', folder);
  const as = (by: string, ...argv: string[]) => runIn(bakery, { GLOPPER_BY: by }, ...argv);
  await as('Ann', 'add', 'user', 'Baker', '--user-type', 'agent', '--guides', 'Bake cakes');
  await as('Ann', 'set', 'Baker', '--instructions', 'Be quick.');
  const said = await as('Baker', 'guide');
  expect(said).toMatch(
    /^You are Baker[^]*Be quick\.[^]*Bake cakes \(`glopper guide cakes\/bake`\)[^]*Bake it\.[^]*Start here\./u,
  );
  expect(said.match(/cakes\/bake`/gu)).toHaveLength(1);
  expect(said).toContain('cakes/judge`: When you judge.');
  expect(await as('Ann', 'guide')).toMatch(/^Start here\.[^]*cakes\/bake`/u);
  expect(await as('Baker', 'guide', 'judge cakes')).toMatch(/^You are Baker[^]*Be quick\.\n\n---\n\nBake it\./u);

  await as('Ann', 'set', 'Baker', '--guides', 'Bake cakes', '--guides', 'tidy');
  expect(await as('Baker', 'guide')).toMatch(/Your guide Bake cakes[^]*Your guide Tidy up[^]*Sweep\.[^]*Start here\./u);

  put(folder, 'extension.json', JSON.stringify({ ...EXTENSION, guides: [{ ...BAKE, id: 'oven' }] }));
  expect(await as('Baker', 'guide')).toMatch(/Notice: [^\n]*cakes\/bake[^]*Start here\.[^]*cakes\/oven/u);
  expect(await as('Ann', 'show', 'Baker')).toMatch(/Problem: Guides on Baker references missing guide cakes\/bake/u);
  await run('install', folder);
  expect(readdirSync(join(home, '.claude/skills'))).toEqual(['glopper', `glopper-${EXTENSION.id}-oven`]);
});

test('every guide a user can be given is listed with when to read it, before anybody has one', async () => {
  const bakery = newProject();
  onTestFinished(() => {
    remove(bakery);
  });
  const there = (...argv: string[]) => runIn(bakery, { GLOPPER_BY: 'Ann' }, ...argv);
  await run('you', 'Ann');
  await there('init', '--name', 'Bakery');
  await there('install', folder);
  expect(await there('choices', 'guides')).toMatch(
    /^Guides: .*\n {2}Bake cakes: Bake "round" cakes: all\.\n {2}Judge cakes: When you judge\.\n {2}Tidy up: When you are done\.$/u,
  );
  await there('add', 'user', 'Baker', '--user-type', 'agent', '--guides', 'Judge cakes');
  expect(await there('show', 'Baker')).toContain('cakes/judge Judge cakes');
  expect(await there('show', 'judge cakes')).toMatch(/^Users: Baker$/mu);
  expect(await there('choices', '--tab', 'overview/team')).not.toContain('Users'); // each would only be itself
  await there('archive-user', 'Baker');
  expect(await there('show', 'judge cakes')).not.toMatch(/^Users:/mu);

  const tarts = Array.from({ length: 60 }, (_, i) => ({ ...BAKE, id: `tart-${i}`, name: `Tart ${i}` }));
  put(folder, 'extension.json', JSON.stringify({ ...EXTENSION, guides: tarts }));
  await run('install', folder);
  const many = await there('choices', 'guides');
  expect(many).toMatch(/ {2}Tart 49: [^\n]*\n {2}11 more: --matching WORDS$/u);
  expect(await there('choices', 'guides', '--matching', 'tart 59')).toMatch(/^Guides: [^\n]*\n {2}Tart 59: [^\n]*$/u);
});

test('an agent needs a guide to join the team and keeps its last one, and one without any is a problem that stops nothing', async () => {
  const bakery = newProject();
  onTestFinished(() => {
    remove(bakery);
  });
  const there = (...argv: string[]) => runIn(bakery, { GLOPPER_BY: 'Ann' }, ...argv);
  await run('you', 'Ann');
  await there('init', '--name', 'Bakery');
  const baker = ['add', 'user', 'Baker', '--user-type', 'agent'];
  expect(await there(...baker)).toMatch(/^Specify --guides for Baker\./u);
  expect(await there(...baker, '--guides', 'first')).toMatch(/^Every agent already gets Work here /u);
  await there('install', folder);
  const [id = ''] = (await there(...baker, '--guides', 'Bake cakes')).split(' ');
  expect(await there('set', 'Baker', '--guides', 'none')).toMatch(/^Baker needs at least one guide\./u);
  expect(await there('add', 'user', 'Theo', '--user-type', 'person')).toContain('Theo');
  await there('uninstall', 'cakes');
  expect(await there('project')).not.toContain('without a guide'); // one that isn't here has a problem of its own

  const file = join(bakery, `glopper/team/baker-${id}.json`);
  put(
    bakery,
    `glopper/team/baker-${id}.json`,
    readFileSync(file, 'utf8').replace(/"guides": \[[^\]]*\]/u, '"guides": null'),
  );
  expect(await there('project')).toMatch(/Notice: Agents without a guide: Baker\. Give/u);
  expect(await there('show', 'Baker')).toContain(
    `Problem: Baker has no guide. Every agent needs at least one: glopper set ${id} `,
  );
  expect(await there('set', 'Baker', '--description', 'Bakes.')).toMatch(/^\w+ Baker \(User/u);
  await there('archive-user', 'Baker');
  expect(await there('project')).not.toContain('without a guide');
  expect(await there('show', 'Baker')).not.toContain('Problem');
});

test('a guide of the project goes by its own ID, and nothing else of that name is taken for it', async () => {
  const bakery = newProject();
  onTestFinished(() => {
    remove(bakery);
  });
  const as = (by: string, ...argv: string[]) => runIn(bakery, { GLOPPER_BY: by }, ...argv);
  const there = (...argv: string[]) => runIn(bakery, { GLOPPER_BY: 'Ann' }, ...argv);
  await run('you', 'Ann');
  await there('init', '--name', 'Bakery');
  await there('install', folder);
  const guide = { id: 'release', name: 'Send cakes out', about: 'When you release.', file: 'guides/release.md' };
  const bring = (...all: object[]) => {
    put(bakery, 'glopper/guides.json', JSON.stringify({ format: 1, guides: all }));
  };
  bring(guide);
  put(bakery, 'glopper/guides/release.md', 'Box it.');
  await there('add', 'user', 'Baker', '--user-type', 'agent', '--guides', 'release');
  expect(await as('Baker', 'guide')).toMatch(
    /\(`glopper guide release`\)[^]*Box it\.[^]*Start here\.[^]*cakes\/bake`/u,
  );
  expect(await there('guide')).toMatch(/`glopper guide release`: When you release\./u);
  expect(await there('guide', 'release')).toMatch(/^Box it\./u);

  await there('add', 'task', 'Release', '--requested-by', 'Ann');
  await there('add', 'task', 'Dough', '--requested-by', 'release', '--branch', 'release');
  expect(await there('show', 'release')).toMatch(/ Release \(Task/u);
  expect(await there('show', 'dough')).toMatch(/^[^\n]*\)\n[^]*Requested by: release\nBranch: release\n/u);
  expect(await there('choices', 'branch')).toBe('Branch: release, No branch');

  bring({ ...guide, id: 'tidy' }, { ...guide, id: 'icing', file: 'guides/icing.md' });
  expect(await there('project')).toMatch(/guides\.json: Guide icing: missing guides\/icing\.md/u);
  expect(await there('guide')).toMatch(/guide project\.guides\/tidy`[^]*guide basics\/tidy`/u);
  expect(await there('show', 'Baker')).toMatch(/Guides on Baker references missing guide project\.guides\/release/u);
  expect(await as('Baker', 'guide')).toMatch(/Notice: [^\n]*release[^]*Start here\./u);
});

const RELEASE = { id: 'release', name: 'Send cakes out', about: 'When you release.', file: 'guides/release.md' };
/** A bakery with a guide of its own and an agent who works by it. */
async function guided() {
  const bakery = newProject();
  onTestFinished(() => {
    remove(bakery);
  });
  const there = (...argv: string[]) => runIn(bakery, { GLOPPER_BY: 'Ann' }, ...argv);
  await run('you', 'Ann');
  await there('init', '--name', 'Bakery');
  put(bakery, 'glopper/guides.json', JSON.stringify({ format: 1, guides: [RELEASE] }));
  put(bakery, 'glopper/guides/release.md', 'Box it.');
  await there('add', 'user', 'Baker', '--user-type', 'agent', '--guides', 'release');
  return { bakery, there };
}

test('the short ID of a guide hides no record, and what a guide cannot take never means one', async () => {
  const { there } = await guided();
  expect(await there('show', 'release')).toMatch(/^project\.guides\/release Send cakes out/u);
  expect(await there('move', 'release', 'done')).toMatch(/^Send cakes out is a guide;/u);
  const notes = ['add', 'task', 'Release notes', '--requested-by', 'Ann'];
  expect(await there(...notes, '--blocked-by', 'release')).toBe(
    'Send cakes out is not an epic, task, asset, or other work',
  );
  await there(...notes);
  expect(await there('show', 'release')).toMatch(/^release matches 2 records\.[^]*project\.guides\/release /u);
  expect(await there('show', 'project.guides/release')).toMatch(/^project\.guides\/release Send cakes out/u);
  expect(await there('comment', 'release', 'Boxed.')).toMatch(/Ann[^]*Boxed\./u);
  expect(await there('assign', 'release', 'Ann')).toContain('Release notes (Task');
  expect(await there('move', 'release', 'done')).toContain('Release notes (Task');
  expect(await there('set', 'release', '--branch', 'oven')).toContain('Release notes (Task');
});

test('the guides that a text links to come last, each once, and not when they are there already', async () => {
  const { bakery, there } = await guided();
  const frost = { id: 'frost', name: 'Frost cakes', about: 'When you frost.', file: 'guides/frost.md' };
  put(bakery, 'glopper/guides.json', JSON.stringify({ format: 1, guides: [RELEASE, frost] }));
  put(bakery, 'glopper/guides/release.md', '[Frost](frost.md#thin) it, and [frost](frost.md) it again.');
  put(bakery, 'glopper/guides/frost.md', 'Before you [send it out](release.md).');
  const last = /\n\nGuides mentioned above\n- `glopper guide frost`: When you frost\.$/u;
  const baker = () => runIn(bakery, { GLOPPER_BY: 'Baker' }, 'guide');
  expect(await there('guide', 'release')).toMatch(last);
  expect(await baker()).toMatch(last);
  await there('set', 'Baker', '--guides', 'release', '--guides', 'frost');
  expect(await baker()).not.toContain('mentioned above');
});

test('while nobody can read the guides of a project, no message calls them missing', async () => {
  const { bakery, there } = await guided();
  put(bakery, 'glopper/guides.json', '<<<<<<< HEAD\n{ "format": 1, "guides": [] }\n=======\n');
  const why = /glopper\/guides\.json[^]*Git/u;
  const add = ['add', 'user', 'Theo', '--user-type', 'agent'];
  const said = [
    await there('show', 'Baker'),
    await there(...add),
    await there(...add, '--guides', 'release'),
    await there('guide', 'release'),
  ];
  for (const one of said) {
    expect(one).toMatch(why);
    expect(one).not.toMatch(/missing guide|has none yet|remove it|none available/u);
  }
});
