import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { z } from 'zod';
import { NEEDED, bakery, EXTENSION, INSTALLED, linkTo, putProject, shut } from '#backend/calls/sample.ts';
import { command } from './command.ts';
import { commandFor } from './command/options.ts';
import { putBasics, TERMINAL } from './command/sample.ts';
import { commands } from './named.ts';

const { root, end } = bakery();
/** A folder that is in no project. */
const elsewhere = `${root}-elsewhere`;
afterAll(() => {
  end();
  rmSync(elsewhere, { recursive: true, force: true });
});

const typed = { ...TERMINAL, home: root, env: { GLOPPER_BY: 'Ann' } };
const run = (...argv: string[]) => command(argv, { ...typed, folder: join(root, 'art') }, INSTALLED);

test('somebody works on a task from its first day to its last', async () => {
  const added = await run('add', 'task', 'Bake bread', '--requested-by', 'Ann', '--description', 'With seeds.');
  const [id = ''] = added.text.split(' ');
  expect(added).toEqual({ isFine: true, code: 0, text: `${id} Bake bread (Task, To do, Ann)` });
  const [comment = ''] = (await run('comment', id, 'Which seeds?')).text.split(' ');
  await run('reply', id, comment, 'Poppy.');
  const { text } = await run('show', 'bake bread');
  expect(text).toContain(`${id} Bake bread (Task, To do, Ann)`);
  expect(text).toMatch(/With seeds\.[^]*Which seeds\?\n {4}\w+ Ann: Poppy\./u);
  await run('move', id, 'done');
  expect((await run('find', 'bake', '--status', 'Done')).text).toBe(`${id} Bake bread (Task, Done)`);
  expect((await run('find', '--tab', 'bake bread/activity')).text).toContain('Poppy.');
});

test('whoever looks for something hears which folder nobody can look into', async () => {
  const closed = 'glopper/work: could not be opened';
  const open = shut(root, 'glopper/work');
  try {
    const { text } = await run('find', 'plums');
    expect(text).toContain(`Notice: ${closed}`);
    expect(text).toContain('Nothing found.');
    expect((await run('show', 'plums')).text).toContain(closed);
  } finally {
    open();
  }
  const openAll = shut(root, 'glopper');
  try {
    expect((await run('add', 'task', 'Buy plums', '--requested-by', 'Ann')).text).toContain(
      'glopper cannot be accessed',
    );
  } finally {
    openAll();
  }
});

const REVISION = /revision (\w{8})/iu;
const revisionIn = (text: string) => ['--revision', REVISION.exec(text)?.[1] ?? ''];
const THEO = ['--by', 'Theo'];

test('a file is attached and reviewed from the folder somebody is in', async () => {
  const base = ['lantern lantern-0', '--part', 'base'];
  await run('move', 'lantern lantern-0', 'in-progress', '--part', 'base');
  writeFileSync(join(root, 'art/info.json'), '\uFEFF{"tools": [{"name": "Öfchen"}]}');
  await run('attach', ...base, 'lantern-0/base.txt', '--file-info', 'lantern-0/base.txt=info.json');
  expect((await run('file', 'art/lantern-0/base.txt')).text).toContain('Öfchen');
  writeFileSync(join(root, 'art/info.json'), '\uFEFF{}', 'utf16le');
  const other = await run('attach', ...base, 'lantern-0/base.txt', '--file-info', 'lantern-0/base.txt=info.json');
  expect(other.text).toContain('info.json is not UTF-8 text');
  const info = 'lantern-0/base.txt={"tools": [{"name": "Oven"}]}';
  const { text } = await run('attach', ...base, 'lantern-0/base.txt', '--file-info', info);
  expect((await run('file', 'art/lantern-0/base.txt')).text).toContain('Oven');
  expect(text).toMatch(
    /^Lantern lantern-0, base, bake: attached, revision \w{8}\nbase, bake: In progress\n {2}Needs Taste$/u,
  );
  expect((await run('move', ...base, 'in-review')).text).toMatch(
    /^Lantern lantern-0, base, bake: moved to In review\nbase, bake: In review\n {2}Needs Taste\n {2}Needs a reviewer\. /u,
  );
  expect((await run('show', 'lantern lantern-0')).text).toMatch(
    /Stages\n {2}bake: Do it\.\n {4}Done when: It is done\./u,
  );
  mkdirSync(elsewhere);
  writeFileSync(join(elsewhere, 'photo.png'), 'Dark');
  const evidence = ['--evidence', join(elsewhere, 'photo.png')];
  const judged = await run('move', ...base, 'needs-changes', 'Too dark', ...revisionIn(text), ...THEO, ...evidence);
  expect(judged.text).toContain('base, bake: Needs changes');
  const photo = 'art/lantern-0/evidence/photo.png';
  expect(readFileSync(join(root, photo), 'utf8')).toBe('Dark');
  const step = ['show', ...base, '--stage', 'bake'];
  expect((await run(...step)).text).toContain(`Evidence: ${photo}\n`);
  writeFileSync(join(root, photo), 'Bright');
  expect((await run(...step)).text).toContain(`Evidence: ${photo} (changed)\n`);
  linkTo(join(root, '.glopper'), join(elsewhere, 'made'));
  const secret = await run('comment', 'eggs', 'Look', '--files', join(elsewhere, 'made/cache.db'));
  expect(secret.text).toContain('cannot reference files inside .glopper');
  const several = await run('comment', 'lantern lantern-0', 'Look', '--files', 'lantern-0/*.txt');
  expect(several.text).toContain('Wildcards are not supported; repeat --files for each file');
});

test('whoever makes or reviews a step sees the files before it and what was said about them', async () => {
  const cake = 'lantern lantern-0';
  const base = [cake, '--part', 'base', '--stage', 'bake'];
  const step = ['show', cake, '--stage', 'bake', '--part'];
  await run('move', ...base, 'in-review');
  const revision = revisionIn((await run(...step, 'base')).text);
  await run('result', ...base, 'taste', 'pass', 'Sweet', '--file', 'base.txt', ...revision);
  await run('add-part', cake, 'lid', 'bake');
  for (const part of ['top', 'lid']) await run('plan', cake, 'bake', '--part', part, '--after', 'base.bake');
  expect((await run('show', cake)).text).not.toContain('Previous completed steps');
  await run('move', ...base, 'done', 'Good.\nGlaze the edge later.', ...revision, ...THEO);
  expect((await run('show', cake)).text).toMatch(
    /\n\nPrevious completed steps\n {2}base, bake \(before lid, bake; top, bake\)\n {4}\w{8} by Ann: art\/lantern-0\/base\.txt\n {4}Review by .*, Done: Good\.\n {4}Glaze the edge later\.\n {4}In full, with 1 result: glopper show \w+ --stage bake --part base\n\n/u,
  );
  expect((await run(...step, 'base')).text).toMatch(/\n {2}Files\n {4}art\/lantern-0\/base\.txt\n[^]*Sweet[^]*Good\./u);
  expect((await run('attach', cake, 'lantern-0/base.txt')).text).toMatch(/\nbake is waiting for .*lid, bake/u);

  writeFileSync(join(root, 'art/lantern-0/more.txt'), 'Glaze');
  expect((await run('attach', ...base, 'lantern-0/more.txt')).text).toMatch(
    /attached, revision .*\nThis stage was Done\..*\nbase, bake: Changed\n {2}Files changed since Done: art\/lantern-0\/more\.txt \(attached\)\n/u,
  );
  const { text: changed } = await run(...step, 'base');
  expect(changed).toMatch(
    /\n {2}Earlier revisions .*--revision REVISION\)\n {4}\w{8} by Ann, .*, 1 file: Done by .*\n/u,
  );
  const earlier = / revision \w{8} by Ann, .*\n {2}Files\n.*base\.txt\n {2}Review by .*Good\.[^]*Sweet\n/u;
  expect((await run(...step, 'base', ...revision)).text).toMatch(earlier);
  expect((await run(...step, 'base', '--revision', 'abcdef12')).text).toMatch(/^Unknown revision abcdef12\. .*\w{8}/u);
  expect(changed).toMatch(/Before this change\n {4}Review of .*Good\.\n[^]*base\.txt, by Ann, \w{3} \d+\): Sweet/u);
});

test('what a choice is for is there before any record has it', async () => {
  const folder = `${root}-empty`;
  mkdirSync(folder);
  const inside = { ...typed, folder };
  await command(['init', 'Pier'], inside, INSTALLED);
  const uses = { id: EXTENSION.id, version: EXTENSION.version, from: 'https://example.com/cakes.zip' };
  putProject(folder, { name: 'Pier', extensions: [...NEEDED, uses] });
  const { text } = await command(['choices', 'asset-type'], inside, INSTALLED);
  rmSync(folder, { recursive: true, force: true });
  expect(text).toMatch(/^Asset type\n {2}Cake: \S/u);
});

test('from a worktree, a path is the file there and never the one with that path in the project', async () => {
  const oven = `${root}-oven`;
  const git = join(root, '.git/worktrees/oven');
  for (const folder of [git, join(oven, 'glopper'), join(oven, 'art/lantern-0')])
    mkdirSync(folder, { recursive: true });
  writeFileSync(join(git, 'commondir'), '../..\n');
  writeFileSync(join(oven, '.git'), `gitdir: ${git}\n`);
  writeFileSync(join(oven, 'glopper/project.json'), '{}');
  writeFileSync(join(oven, 'art/lantern-0/base.txt'), 'Burnt');
  const there = async (...argv: string[]) =>
    (await command(argv, { ...typed, folder: join(oven, 'art') }, INSTALLED)).text;
  const main = `${root.replaceAll('\\', '/')}/art/lantern-0`;
  const shown = await there('comment', 'eggs', '--files', 'lantern-0/base.txt', '--json');
  const { comment } = z
    .object({ comment: z.object({ files: z.tuple([z.object({ path: z.string() })]) }) })
    .parse(JSON.parse(shown));
  expect(readFileSync(join(root, comment.files[0].path), 'utf8')).toBe('Burnt');
  const attach = ['attach', 'lantern lantern-0', '--stage', 'bake', '--part', 'top'];
  expect(await there(...attach, 'lantern-0/base.txt')).toContain(`is outside ${main}. Move it into that folder first`);
  expect(await there(...attach, 'base.txt')).toContain('File not found');
  expect(await there(...attach, `${main}/base.txt`)).toContain('attached');
  expect(await there('file', 'lantern-0/base.txt')).toContain(`Use ${main}/base.txt`);
  rmSync(oven, { recursive: true, force: true });
});

test('a folder becomes a project once, and what is in it stays', async () => {
  const folder = `${root}-new`;
  mkdirSync(folder);
  const inside = { ...typed, folder };
  const init = () => command(['init', 'Harbor'], inside, INSTALLED);
  const latin = Buffer.from('Sei nett, Jürgen.', 'latin1');
  writeFileSync(join(folder, 'AGENTS.md'), latin);
  expect((await init()).text).toContain('AGENTS.md is not UTF-8 text');
  expect(readFileSync(join(folder, 'AGENTS.md'))).toEqual(latin);
  writeFileSync(join(folder, 'AGENTS.md'), 'Be kind.\r\n');
  expect((await init()).text).toContain('Initialized project Harbor');
  expect((await init()).text).toContain('A Glopper project already exists in');
  expect(readFileSync(join(root, '.glopper/projects.json'), 'utf8')).toContain('-new"');
  await command(['add', 'user', 'Ann', '--user-type', 'person'], inside, INSTALLED);
  const added = await command(['add', 'task', 'Build a pier', '--requested-by', 'Ann'], inside, INSTALLED);
  const { text } = await command(['project'], { ...inside, env: {} }, INSTALLED);
  const agents = readFileSync(join(folder, 'AGENTS.md'), 'utf8');
  rmSync(folder, { recursive: true, force: true });
  expect(added.text).toContain('Build a pier (Task, To do, Ann)');
  expect(text).not.toContain('Notice');
  expect(agents).toMatch(/^Be kind\.\r\n\r\nThis project uses Glopper.*\r\n$/u);
});

test('an agent starts with its instructions, and nobody else reads anything of it', async () => {
  const own = putBasics(elsewhere);
  const as = async (by: string | undefined, ...argv: string[]) =>
    (
      await command(
        argv,
        { ...typed, folder: root, own, env: { GLOPPER_BY: by, GLOPPER_INFO: 'agent-effort=High' } },
        INSTALLED,
      )
    ).text;
  const baker = ['add', 'user', 'Baker', '--user-type', 'agent', '--guides', 'Bake cakes', '--description', 'Bakes.'];
  const [id = ''] = (await as('Ann', ...baker, '--manager', 'Ann')).split(' ');
  // As if from before every agent needed a guide
  const file = join(root, `glopper/team/baker-${id}.json`);
  writeFileSync(file, readFileSync(file, 'utf8').replace(/"guides": \[[^\]]*\]/u, '"guides": null'));
  expect(await as('Baker', 'guide')).toMatch(/^You are Baker, .*team\.\n\nBakes\.\n\n---\n\nStart here\./u);
  await as('Ann', 'set', 'Baker', '--instructions', 'Ask **Theo** before you bake.');
  expect(await as('baker', 'guide')).toMatch(
    /^You are Baker, [^]*Ask \*\*Theo\*\* before you bake\.\n\n---\n\nStart here\./u,
  );
  expect(await as('baker', 'project')).toContain('You are Baker. Follow your instructions: glopper guide');
  expect(await as('Ann', 'show', 'Baker')).toMatch(/Manager: Ann[^]*Bakes\.\n\nInstructions\nAsk \*\*Theo\*\* /u);
  await as('Ann', 'set', 'Ann', '--description', 'Bakes on Sundays.');
  for (const name of ['Ann', 'eggs'])
    expect(await as('Ann', 'set', name, '--instructions', 'Hurry.')).toBe('Only agent users have instructions');
  for (const by of ['Ann', undefined]) expect(await as(by, 'guide')).toMatch(/^Start here\./u);
  const nobody = "Notice: Somebody is not on this project's team. Run glopper onboard to see who is";
  expect(await as('Somebody', 'guide')).toContain(`${nobody}\n\n---\n\nStart here.`);
  expect(await as('Somebody', 'project')).toContain(nobody);
  expect(await as('Ann', 'set', 'Baker', '--branch', 'oven')).toContain('branch is not a property of a user');
  expect(await as('Ann', 'set', 'Baker')).toBe('Specify at least one field to update');
  const broken = join(root, 'glopper/team/broken-2222222222.json');
  writeFileSync(broken, '{');
  expect(await as('Bakr', 'guide')).toMatch(
    /^Notice: Could not determine whether Bakr is on the team[^]*Start here\./u,
  );
  rmSync(broken);
});

test('somebody says who they are outside of any project, and Glopper never signs for them by itself', async () => {
  const nowhere = { ...typed, folder: tmpdir(), env: {} };
  const own = async (env: Record<string, string>) =>
    (await command(['find', '--assignee', 'me'], { ...nowhere, folder: root, env }, INSTALLED)).text;
  expect(await own({})).toContain('Glopper does not know who you are yet');
  expect(await own({ GLOPPER_BY: 'Bakr' })).toContain('Bakr is not on this project');
  expect((await command(['you'], nowhere, INSTALLED)).text).toContain('Provide your name');
  expect((await command(['you', 'Zoe'], nowhere, INSTALLED)).text).toContain('You are Zoe');
  const whose = 'Notice: me is Zoe. Set GLOPPER_BY';
  expect(await own({ CLAUDECODE: '1' })).toContain(whose);
  for (const env of [{}, { CLAUDECODE: '1', GLOPPER_BY: 'Ann' }]) expect(await own(env)).not.toContain(whose);
  const { text } = await command(['comment', 'eggs', 'Six'], { ...nowhere, folder: root }, INSTALLED);
  expect(text).toBe('Specify a user with --by NAME. New here? Run glopper onboard');
});

test.each([
  [['add', 'task', 'Pie'], 'Specify --requested-by for Pie'],
  [['add', 'task', 'Pie', '--requested-by', 'Ann', '--descripton', 'Hot'], '--description, '],
  [['set', 'eggs', '--epics', 'Party'], '--epics is not a property of a task. Did you mean --epic?'],
  [['add', 'user', 'Whisk'], 'Specify --user-type agent or --user-type person for Whisk'],
  [['assign', 'eggs', 'Whisk'], 'or add one only for a new role with glopper add user NAME --user-type agent'],
  [['assign', 'lantern lantern-0', 'Ann'], 'Cannot assign anyone to Lantern lantern-0 as a whole right now'],
  [['move', 'lantern lantern-0', 'done', '--part', 'top', '--stage', 'bake'], 'top, bake to Done:'],
  [['find', '--status', 'Lost'], 'Lost is not a value of Status. Use '],
  [['find', '--color', 'red'], 'Cannot filter by color. Use '],
  [['find', '--group', 'color'], 'Cannot group by color. Use '],
  [['add', 'cake', 'Pie'], 'cake is not a type here. Use '],
  [['comment', 'eggs', ' '], 'TEXT: cannot be empty'],
  [['comment', 'eggs', '--files', 'http://[::1'], '--files: http://[::1 is not a valid web URL'],
  [
    ['comment', 'eggs', '--files', 'https://ann:pie@example.com'],
    '--files: URL must not include a username or password.',
  ],
  [['paint', 'eggs'], 'Unknown command: paint'],
  [['tools', 'saw'], 'saw is not a tool. Use Mixer'],
  [['show', 'eggs', '--project', '../gone'], 'No Glopper project found in '],
])('glopper %j is refused', async (argv, why) => {
  const { isFine, text } = await run(...argv);
  expect(isFine).toBe(false);
  expect(text).toContain(why);
});

test.each(Object.keys(commands).map(commandFor))('glopper help %s explains all it takes', async (name) => {
  const { isFine, text } = await run('help', name);
  expect(isFine).toBe(true);
  expect(text).not.toMatch(/ {2}\n|undefined/u);
});

test.each([
  ['set', true],
  ['plan', true], // only a list that takes the place of the one before
  ['comment', false], // whose files are new each time
])('glopper help %s says that none clears a value: %s', async (name, says) => {
  expect((await run('help', name)).text.endsWith('\n\nUse none to clear a value')).toBe(says);
});

test('a new asset and a fork go to whoever the command names', async () => {
  const CY = ['--assignee', 'Cy', '--requested-by', 'Ann'];
  const added = await run('add', 'asset', 'Pie', '--asset-type', 'cake', '--folder', 'art/pie', ...CY);
  const [id = ''] = added.text.split(' ');
  expect((await run('show', id)).text).toContain('Assigned to Cy');
  mkdirSync(join(root, 'art/pie'), { recursive: true });
  writeFileSync(join(root, 'art/pie/pie.txt'), 'Plum');
  const { text } = await run('attach', id, 'pie/pie.txt');
  await run('move', id, 'in-review');
  await run('move', id, 'done', 'Good', ...revisionIn(text), ...THEO);
  const forked = await run('fork', id, 'pack', '--folder', 'art/forked', ...CY);
  const [fork = ''] = forked.text.split(' ');
  expect((await run('show', fork)).text).toContain('Assigned to Cy');
});
