/** Tools that decide by themselves, started for real. */
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { bakery, EXTENSION, findsWith, INSTALLED, newProject, put, remove, aCake } from '#backend/calls/sample.ts';

const [TOOLS, VALIDATIONS] = ['glopper/tools.json', 'glopper/validations.json'];
import { command } from '#ways/command.ts';
import { TERMINAL } from './sample.ts';
import { watch } from '#ways/watch.ts';

/** Does what the file says that it is asked about. */
const TOOL = `
import { readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
const { validation, files } = JSON.parse(readFileSync(process.argv.at(-1), 'utf8'));
const said = files.map(({ path }) => readFileSync(path, 'utf8'));
if (said.includes('crash')) { console.error('No oven'); process.exit(3); }
const tell = (results) => writeFileSync('answer.json', JSON.stringify({ results }));
writeFileSync('seen.txt', validation);
if (said.includes('elsewhere')) {
  symlinkSync(dirname(files[0].path), 'out', 'junction');
  tell([{ outcome: 'pass', finding: 'Golden', evidence: ['out/pie.txt'] }]);
} else if (said.includes('mumble')) tell([{ outcome: 'open', finding: 'Hm' }]);
else if (said.includes('burnt'))
  tell(files.map(({ name }) => ({ file: name, outcome: 'fail', finding: 'Black', evidence: ['seen.txt'] })));
else if (!said.includes('silent')) tell([{ outcome: 'pass', finding: 'Golden' }]);
`;
const [bake] = EXTENSION.stages;
const [cake] = EXTENSION.types;
const [mixer] = EXTENSION.tools;
const [taste] = EXTENSION.validations;
const oven = { ...mixer, id: 'oven', name: 'Oven', run: ['./oven.mjs'], validate: ['./oven.mjs'] };
const byTool = { ...taste, on: ['whole'], method: 'automatic', tools: ['oven'] };

let project: ReturnType<typeof bakery>;
let [home, folder] = ['', ''];
let told: string[] = [];
beforeEach(() => {
  [home, folder] = [newProject(), newProject()];
  told = [];
  finds = findsWith(folder, {
    stages: [bake],
    types: [{ ...cake, stages: ['bake'], optional: undefined }],
    tools: [oven],
    validations: [
      { ...byTool, id: 'colour', name: 'Colour' },
      { ...byTool, id: 'crust', name: 'Crust', proves: 'It holds.' },
    ],
  });
  project = bakery(finds);
  writeFileSync(join(folder, 'oven.mjs'), TOOL);
});
afterEach(() => {
  project.end();
  [home, folder].forEach(remove);
});

let finds = INSTALLED;
const terminal = {
  ...TERMINAL,
  env: { GLOPPER_BY: 'ann' },
  tell: (line: string) => told.push(line),
  /** An extension would bring what runs it. */
  watch: (program: string, args: readonly string[], options: Parameters<typeof watch>[2]) =>
    watch(process.execPath, [program, ...args], options),
};
const run = (...argv: string[]) => command(argv, { ...terminal, folder: project.root, home }, finds);
const step = async () => (await project.asking.show({ name: 'Pie' })).workflow?.steps[0];
const outcomes = async () => (await step())?.validations.map(({ outcome }) => outcome);
const revisionNow = async () => (await step())?.revision ?? '';

async function attach(said: string) {
  put(project.root, 'art/pie/pie.txt', said);
  await project.asking.attach({ name: 'Pie', files: ['art/pie/pie.txt'], by: 'ann' });
}
async function newPie(said: string) {
  await project.asking.add(aCake('Pie', 'art/pie'));
  await attach(said);
}

test('a tool decides before anybody asks for a review, and nobody can type that', async () => {
  await newPie('golden');
  const revision = await revisionNow();
  const typed = { name: 'Pie', revision, validation: 'colour', outcome: 'pass', finding: 'Fine', by: 'Theo' } as const;
  await expect(project.asking.result(typed)).rejects.toThrow('glopper validate');
  await project.asking.move({ name: 'Pie', status: 'in review', by: 'ann' });
  const done = { name: 'Pie', revision, status: 'done', note: 'Good', by: 'Theo' } as const;
  await expect(project.asking.move(done)).rejects.toThrow('Run glopper validate');

  const { isFine, text } = await run('validate', 'Pie');
  expect(text).toContain('Colour, pass: Golden');
  expect(isFine).toBe(true);
  expect(told.filter((line) => line.startsWith('Running'))).toHaveLength(2);
  expect((await run('validate', 'Pie')).text).toContain('already has a result'); // so nothing runs again
  expect(told.filter((line) => line.startsWith('Running'))).toHaveLength(2);

  await project.asking.move(done);
  writeFileSync(join(folder, 'oven.mjs'), TOOL.replaceAll("'pass'", "'fail'"));
  expect((await run('validate', 'Pie', 'colour', '--stage', 'bake')).text).toContain('Colour, fail');
  expect((await step())?.workflowProgress).toBe('done');
});

test('a tool that fails keeps no other one from running', async () => {
  await newPie('crash');
  const { text } = await run('validate', 'Pie');
  expect(text.match(/Oven exited with code 3\n\s+No oven/gu)).toHaveLength(2);
});

test.each(['crash', 'silent', 'mumble', 'elsewhere'])('no answer is no result, as with "%s"', async (said) => {
  await newPie(said);
  expect((await run('validate', 'Pie', 'colour')).isFine).toBe(false);
  expect(await outcomes()).toEqual([undefined, undefined]);
  // What a tool only links to stays where it is
  expect(readFileSync(join(project.root, 'art/pie/pie.txt'), 'utf8')).toBe(said);
});

test('a tool that somebody fixed takes back all that it said before', async () => {
  await newPie('burnt');
  await run('validate', 'Pie', 'colour');
  expect(await outcomes()).toEqual(['fail', undefined]);
  writeFileSync(join(folder, 'oven.mjs'), TOOL.replace("includes('burnt')", "includes('black')"));
  await run('validate', 'Pie', 'colour');
  expect(await outcomes()).toEqual(['pass', undefined]);
});

test('a tool gets a file that stays outside of the project, and its result is about that one', async () => {
  const outside = [{ project: realpathSync.native(project.root), name: 'Art', folder: realpathSync.native(folder) }];
  const own = finds();
  finds = () => ({ ...own, outside });
  await project.asking.add(aCake('Pie', 'art/pie'));
  put(folder, 'oak/pie.txt', 'burnt');
  await run('attach', 'Pie', 'Art:oak/pie.txt');
  expect((await run('validate', 'Pie', 'colour')).text).toContain('Colour, fail (Art:oak/pie.txt): Black');
});

/** The same tool for the stage after baking. */
const packing = (looks_at: string) =>
  findsWith(folder, {
    tools: [{ ...oven, stages: ['bake', 'pack'] }],
    validations: [{ ...byTool, id: 'colour', name: 'Colour', stages: ['pack'], looks_at }],
  });

test('a tool that has to look at more from now on is no longer believed for what it said before', async () => {
  project.end();
  finds = packing('step');
  project = bakery(finds);
  await newPie('golden');
  await project.asking.move({ name: 'Pie', stage: 'bake', status: 'in review', by: 'ann' });
  const colour = async () => {
    const { workflow } = await project.asking.show({ name: 'Pie' });
    return workflow?.steps.find(({ id }) => id === 'pack')?.validations[0]?.results.map(({ outcome }) => outcome);
  };
  const revision = await revisionNow();
  await project.asking.move({
    name: 'Pie',
    stage: 'bake',
    revision,
    status: 'done',
    note: 'Good',
    by: 'Theo',
  });
  for (const name of ['box', 'lid']) put(project.root, `art/pie/${name}.txt`, 'burnt');
  await project.asking.attach({ name: 'Pie', stage: 'pack', files: ['art/pie/box.txt', 'art/pie/lid.txt'], by: 'ann' });
  await run('validate', 'Pie', 'colour', '--stage', 'pack');
  expect(await colour()).toEqual(['fail', 'fail']);
  finds = packing('below');
  await run('validate', 'Pie', 'colour', '--stage', 'pack');
  expect(await colour()).toEqual(['fail', 'fail']);
  put(project.root, 'art/pie/pie.txt', 'golden too');
  await project.asking.attach({ name: 'Pie', stage: 'bake', files: ['art/pie/pie.txt'], by: 'ann' });
  expect(await colour()).toEqual([]);
});

test('a tool of the project decides for its validations by the same rules', async () => {
  const cakes = { types: ['cakes/cake'], stages: ['cakes/bake'] };
  const own = { ...oven, ...cakes, run: ['./tools/oven.mjs'], validate: ['./tools/oven.mjs'] };
  const saidOf = ['validation, files', 'validation, stage, files'] as const;
  const asks = TOOL.replace(...saidOf).replace("'Golden' }]);\n`", "''");
  put(project.root, 'glopper/tools/oven.mjs', asks.replaceAll("'Golden'", '`${validation} in ${stage}`'));
  const tools = (other: object) => JSON.stringify({ format: 2, tools: [{ ...own, ...other }] });
  const validation = { ...byTool, ...cakes, id: 'colour', name: 'Ours' };
  put(project.root, VALIDATIONS, JSON.stringify({ format: 2, validations: [validation] }));
  put(project.root, TOOLS, tools({}));
  await newPie('golden');
  const { text } = await run('validate', 'Pie', 'project.validations/colour');
  expect(text).toContain('Ours, pass: colour in cakes/bake');
  expect((await run('show', 'Pie', '--stage', 'bake')).text).toMatch(/Ours, pass \(by Oven, run by/u);

  put(project.root, TOOLS, tools({ stages: ['cakes/bare'] }));
  await attach('golden too');
  await run('validate', 'Pie');
  expect(await outcomes()).toEqual(['pass', 'pass', undefined]);
  await project.asking.move({ name: 'Pie', status: 'in review', by: 'ann' });
  const done = { name: 'Pie', status: 'done', note: 'Good', by: 'Theo' } as const;
  const move = async () => project.asking.move({ ...done, revision: await revisionNow() });
  await expect(move()).rejects.toThrow(`Fix this in ${TOOLS} first: Oven: unknown stage cakes/bare`);
  put(project.root, TOOLS, tools({ run: ['oven'] }));
  await expect(move()).rejects.toThrow(`Fix this in ${TOOLS} first: programs: unknown program oven`);
  put(project.root, TOOLS, '{');
  await expect(move()).rejects.toThrow(`Fix this in ${TOOLS} first`);
});

test('a reviewer overrides a fail for one Done, and nothing shows it as passed', async () => {
  await newPie('burnt');
  await run('validate', 'Pie');
  const done = async (by: string, ...more: string[]) => {
    const who = ['--by', by, '--revision', await revisionNow()];
    return (await run('move', 'Pie', 'done', 'Good', '--stage', 'bake', ...who, ...more)).text;
  };
  const both = ['--override', 'Colour=Chocolate is black', '--override', 'crust=It held'];
  await project.asking.move({ name: 'Pie', status: 'in review', by: 'ann' });
  expect(await done('ann', ...both)).toContain('cannot review their own work');
  expect(await done('Theo', ...both.slice(0, 2))).toContain('Crust failed');
  expect(await done('Theo', ...both)).toContain('moved to Done');
  expect((await step())?.validations[0]).toMatchObject({ outcome: 'fail', overridden: 'Chocolate is black' });
  expect((await run('show', 'Pie', '--stage', 'bake')).text).toContain('Colour overridden: Chocolate is black');

  // Whatever the tool says next is there to see, and moves nothing
  writeFileSync(join(folder, 'oven.mjs'), TOOL.replace('Black', 'Very black'));
  await run('validate', 'Pie', 'colour', '--stage', 'bake');
  const later = await step();
  expect(later?.workflowProgress).toBe('done');
  expect(later?.validations.map(({ overridden }) => overridden)).toEqual([undefined, 'It held']);

  await attach('burnt again');
  await project.asking.move({ name: 'Pie', stage: 'bake', status: 'in review', by: 'ann' });
  expect(await done('Theo')).toContain('Needs Colour');
});
