import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { findExtensions } from '#backend/calls/extensions.ts';
import { Here } from '#backend/calls/here.ts';
import { bakery, EXTENSION } from '#backend/calls/sample.ts';
import { command } from '#ways/command.ts';

const { root, end } = bakery();
const folder = `${root}-pies`;
afterAll(() => {
  end();
  rmSync(folder, { recursive: true, force: true });
});

const extensions = findExtensions(root);
const finds = () => ({ extensions: extensions(), types: [] });
const programs = { page: '', start: () => {}, browse: () => Promise.resolve(false) };
const run = async (...argv: string[]) =>
  (await command(argv, { folder: root, home: root, env: {}, input: () => '', programs }, finds)).text;
/** What the extension says from now on. */
const say = (other: object) => {
  writeFileSync(join(folder, 'extension.json'), JSON.stringify({ ...EXTENSION, id: 'pies', name: 'Pies', ...other }));
};

test('an extension in a folder counts from its first day on, and so does each change of it', async () => {
  mkdirSync(folder);
  expect(await run('install', folder)).toContain('it has no extension.json');
  say({ needs: [{ id: 'glop', version: '900.0.0' }] });
  expect(await run('install', folder)).toContain('Pies needs glop 900.0.0');
  expect(await run('extensions')).toBe('No extension is installed');
  say({});
  expect(await run('install', folder)).toMatch(
    /^Pies 1\.2\.0 \(pies\) is installed[^]*This project needs it from now on$/u,
  );
  expect(await run('install', folder)).not.toContain('This project');
  expect(await run('tools')).toContain('mixer');
  say({ version: '1.1.0' });
  expect(await run('project')).toContain('Pies 1.1.0 is too old for this project, which needs 1.2.0');
  expect(await run('extensions')).toContain('Pies 1.1.0 (pies) from ');
  expect(await run('uninstall', 'pies')).toContain('stays as it is');
  expect(await run('uninstall', 'pies')).toContain("isn't installed");
  expect(await run('project')).toContain("The extension pies isn't installed");
});

test('a glop that runs already takes in what somebody installs meanwhile', async () => {
  const here = new Here([{ id: 'bakery', folder: root }], finds, root);
  await here.look('bakery');
  say({});
  await run('install', folder);
  await here.look('bakery');
  const areas = await here.ask('bakery', ({ setup }) => [...setup.areas.keys()]);
  here.close();
  expect(areas).toContain('pies');
});
