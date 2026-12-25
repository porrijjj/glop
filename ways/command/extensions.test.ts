import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { findExtensions } from '#backend/calls/installed.ts';
import { Here } from '#backend/calls/here.ts';
import { bakery, EXTENSION, newProject, remove, zipOf } from '#backend/calls/sample.ts';
import { command } from '#ways/command.ts';

const REPO = 'https://github.com/bakers/pies';
const [OLD, NEW] = ['a'.repeat(40), 'b'.repeat(40)];

let project = bakery();
let [home, folder] = ['', ''];
let told: string[] = [];
let web = new Map<string, Buffer>();
beforeEach(() => {
  project = bakery();
  [home, folder] = [newProject(), newProject()];
  told = [];
  web = new Map();
});
afterEach(() => {
  project.end();
  [home, folder].forEach(remove);
});

const get = (address: string) => {
  const file = web.get(address);
  return file ? Promise.resolve(file) : Promise.reject(new Error(`Nobody expected ${address}`));
};
const finds = () => ({ extensions: findExtensions(home)(), types: [] });
const programs = { page: '', start: () => {}, browse: () => Promise.resolve(false) };
const starts = () => Promise.reject(new Error('Nothing here starts a program'));
const terminal = {
  env: {},
  input: () => '',
  tell: (line: string) => told.push(line),
  get,
  run: starts,
  programs,
  guides: '',
};
const run = async (...argv: string[]) => (await command(argv, { ...terminal, folder: project.root, home }, finds)).text;
/** What the extension says. */
const saying = (other: object) => JSON.stringify({ ...EXTENSION, id: 'pies', name: 'Pies', ...other });
const say = (other: object) => {
  writeFileSync(join(folder, 'extension.json'), saying(other));
};
const needed = () => readFileSync(join(project.root, 'glop/project.json'), 'utf8');
/** All that glop has of it. */
const own = () => {
  const all = join(home, '.glop/extensions/pies');
  return existsSync(all) ? readdirSync(all) : [];
};

test('an extension in a folder counts from its first day on, and so does each change of it', async () => {
  expect(await run('install', folder)).toContain('it has no extension.json');
  say({ needs: [{ id: 'glop', version: '900.0.0' }] });
  expect(await run('install', folder)).toContain('Pies needs glop 900.0.0');
  expect(await run('extensions')).toBe('No extension is installed');
  say({});
  const here = new Here([{ id: 'bakery', folder: project.root }], finds, home);
  await here.look('bakery');
  expect(await run('install', folder)).toMatch(/^Pies 1\.2\.0 \(pies\) is installed[^]*This project needs Pies/u);
  await here.look('bakery'); // which one that runs already does by itself
  expect(await here.ask('bakery', ({ setup }) => [...setup.areas.keys()])).toContain('pies');
  here.close();
  expect(await run('install', folder)).not.toContain('This project');
  say({ version: '1.1.0' });
  expect(await run('project')).toContain('Pies 1.1.0 is too old for this project, which needs 1.2.0');
  expect(await run('uninstall', 'pies')).toContain('stays as it is');
  expect(await run('uninstall', 'pies')).toContain("isn't installed");
  expect(await run('install')).toContain("The extension pies isn't installed. This project has no address for it");
});

test('everybody gets the version of a repo that the project was given', async () => {
  web.set(
    `${REPO}.git/info/refs?service=git-upload-pack`,
    Buffer.from(
      `001e# service=git-upload-pack\n0000003f${OLD} refs/heads/main\n003f${OLD} refs/tags/v1.9.0\n` +
        `003f${OLD} refs/tags/v1.10.0\n0042${NEW} refs/tags/v1.10.0^{}\n003d${OLD} refs/tags/next\n0000`,
    ),
  );
  const packed = { 'pies-b/extension.json': saying({ version: '1.10.0' }), 'pies-b/guides/start.md': 'Roll it.' };
  web.set(`${REPO}/archive/${NEW}.zip`, zipOf(packed));
  expect(await run('install', REPO)).toContain(
    `This project needs Pies 1.10.0 (pies) from now on, from ${REPO}/tree/${NEW}`,
  );
  expect(told).toEqual([`Getting ${REPO}/tree/${NEW}`, expect.stringContaining('can do whatever you can do')]);
  expect(await run('extensions')).toBe(`Pies 1.10.0 (pies) from ${REPO}/tree/${NEW}`);
  await run('uninstall', 'pies');
  expect(own()).toEqual([]);
  expect(await run('project')).toContain(
    `Run glop install pies in this project, which gets it from ${REPO}/tree/${NEW}`,
  );
  const before = needed();
  expect(await run('install')).toContain('Pies 1.10.0 (pies) is installed');
  expect(await run('install')).toContain('pies is here already');
  expect(needed()).toBe(before);
});

test('a new version takes the place of the old one only when it is whole', async () => {
  const at = join(folder, 'pies.zip');
  writeFileSync(at, zipOf({ 'extension.json': saying({}) }));
  await run('install', at);
  const before = own();
  const good = { 'extension.json': saying({ version: '1.3.0' }), 'art/pie.txt': 'Crunchy.' };
  const damaged = zipOf(good);
  damaged.write('Soggy', damaged.indexOf('Crunchy.'));
  const bad: [Buffer, string][] = [
    [zipOf({ ...good, '../../out.txt': 'Hi' }), 'use a path inside the folder'],
    [zipOf({ ...good, 'art/PIE.txt': 'Hi' }), 'the same name on some systems'],
    [damaged, 'art/pie.txt is damaged'],
    [zipOf(good).subarray(0, -30), 'damaged or not complete'],
    [zipOf({ 'pie.txt': 'Hi' }), 'it has no extension.json'],
  ];
  for (const [zip, why] of bad) {
    writeFileSync(at, zip);
    expect(await run('install', at)).toContain(why);
  }
  expect(own()).toEqual(before);
  expect(await run('extensions')).toContain('Pies 1.2.0');
  writeFileSync(at, zipOf(good));
  await run('install', at);
  expect(own()).toHaveLength(1);
  expect(own()).not.toEqual(before);
});

test('a ZIP on a website is only used while it is the same', async () => {
  const address = 'https://example.com/pies.zip';
  web.set(address, zipOf({ 'extension.json': saying({}) }));
  expect(await run('install', address)).toMatch(/from https:\/\/example\.com\/pies\.zip#sha256=[0-9a-f]{64}$/mu);
  await run('uninstall', 'pies');
  web.set(address, zipOf({ 'extension.json': saying({ about: 'Sell pies.' }) }));
  expect(await run('install')).toContain('gives another file than it did before');
  expect(await run('install', 'http://example.com/pies.zip')).toContain('It starts with https://');
});
