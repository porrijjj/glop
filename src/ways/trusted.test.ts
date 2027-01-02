import { chmodSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { doing } from '#backend/calls/list.ts';
import { Here } from '#backend/calls/here.ts';
import { findExtensions, finding } from '#backend/calls/installed.ts';
import { addLibrary, Outside } from '#backend/calls/libraries.ts';
import { Refused } from '#backend/calls/refusal.ts';
import {
  NEEDED,
  bakery,
  EXTENSION,
  INSTALLED,
  newProject,
  OURS,
  putProject,
  remove,
  zipOf,
} from '#backend/calls/sample.ts';

const LIBRARY = 'https://github.com/bakers/library';
const REPO = 'https://github.com/bakers/pies';
const PIES = { id: 'pies', name: 'Pies', by: 'Bakers', about: 'Bake pies.', repo: REPO };
const library = 'bakers/library';

let project: ReturnType<typeof bakery>;
let home = '';
let here = new Here([], INSTALLED, '');
let web = new Map<string, string | Buffer>();
let asked: string[] = [];
let isOffline = false;

const get = (address: string) => {
  asked.push(address);
  if (isOffline || address.includes('/glopper-library/')) return Promise.reject(new Refused('Could not reach GitHub'));
  const file = web.get(address);
  return file === undefined
    ? Promise.reject(new Error(`Nobody expected ${address}`))
    : Promise.resolve(Buffer.from(file));
};
beforeEach(async () => {
  project = bakery();
  home = newProject();
  web = new Map();
  isOffline = false;
  lists(PIES);
  await addLibrary(here, LIBRARY);
  asked = [];
});
afterEach(() => {
  here.close();
  project.end();
  remove(home);
});

/** What the library says, to a Glopper that has only just started. */
function lists(...extensions: object[]): void {
  web.set(`${LIBRARY}/raw/HEAD/library.json`, JSON.stringify({ format: 1, name: 'Bakers', extensions }));
  here.close();
  const outside = new Outside({ get, run: () => Promise.resolve(0) });
  here = new Here([{ id: 'bakery', folder: project.root }], finding(home, OURS), home, { outside });
}
/** Puts a version of the extension into its repo, which can say something else about itself. */
function release(version: string, says: object = {}, files: Readonly<Record<string, string>> = {}) {
  const commit = version.replaceAll('.', '').padEnd(40, '0');
  web.set(`${REPO}.git/info/refs?service=git-upload-pack`, `003f${commit} refs/tags/v${version}\n0000`);
  const extension = JSON.stringify({ ...EXTENSION, id: 'pies', name: 'Pies', version, ...says });
  web.set(`${REPO}/archive/${commit}.zip`, zipOf({ 'extension.json': extension, 'mixer.py': '', ...files }));
}
const version = () => findExtensions(home)()[0]?.version;
const needed = () => readFileSync(join(project.root, 'glopper/project.json'), 'utf8');
const trusted = () => readFileSync(join(home, '.glopper/libraries.json'), 'utf8');
const install = (more = {}) => doing('installListed')(here, { library, id: 'pies', project: 'bakery', ...more });
const look = (how = {}) => doing('updates')(here, how);
const update = () => doing('updateExtension')(here, { id: 'pies', project: 'bakery' });

test('the page installs what a trusted library lists, and nothing else', async () => {
  release('1.2.0');
  await expect(install({ library: 'strangers/library' })).rejects.toThrow('is not in your libraries');
  await expect(install({ library: LIBRARY })).rejects.toThrow('is not in your libraries');
  await expect(install({ id: 'cakes' })).rejects.toThrow('no longer includes extension cakes');
  await expect(install({ id: REPO })).rejects.toThrow('no longer includes extension');
  expect(asked).toEqual([]);
  await install();
  expect(version()).toBe('1.2.0');
  expect(needed()).toContain(`${REPO}/tree/120`);
});

test('the page adds a library only as somebody has seen it, and takes off only one that was added', async () => {
  const other = 'https://github.com/strangers/library';
  const says = (name: string) =>
    web.set(`${other}/raw/HEAD/library.json`, JSON.stringify({ format: 1, name, extensions: [PIES] }));
  const read = (address: string) => doing('library')(here, { address });
  const add = (seen: string) => doing('addLibrary')(here, { address: other, seen });
  const before = trusted();
  await expect(read('https://example.com/strangers/library')).rejects.toThrow('isn’t a GitHub repo link');
  await expect(read(other)).rejects.toThrow('Nobody expected');
  await expect(read(`${LIBRARY}.git`)).rejects.toThrow('Bakers is already added.');
  says('Strangers');
  const { seen } = await read(other);
  expect(trusted()).toEqual(before);
  says('Other strangers');
  const now = await add(seen);
  expect(now).toMatchObject({ isAdded: false, name: 'Other strangers' });
  expect(trusted()).toEqual(before);
  expect(await add(now.seen)).toMatchObject({ isAdded: true });
  expect(trusted()).toContain(other);
  await doing('removeLibrary')(here, { library: other }); // an address isn't its ID
  expect(trusted()).toContain(other);
  await doing('removeLibrary')(here, { library: 'strangers/library' });
  expect(trusted()).toEqual(before);
});

const known = async (more = {}) => (await doing('libraries')(here, more)).libraries.find(({ id }) => id === library);
test('a library that could not be read is read again for whoever asks, unless its own file is wrong', async () => {
  lists(PIES);
  isOffline = true;
  expect(await known()).toMatchObject({ why: 'Could not reach GitHub', isFinal: false });
  isOffline = false;
  expect(await known()).toMatchObject({ why: 'Could not reach GitHub' });
  expect(await known({ retries: true })).toMatchObject({ name: 'Bakers' });
  lists({ ...PIES, repo: 'C:/pies' });
  expect(await known()).toMatchObject({ isFinal: true });
});

test.each([
  ['another website', { repo: 'https://example.com/bakers/pies' }],
  ['a website that looks like GitHub', { repo: 'https://github.com.example.com/bakers/pies' }],
  ['a plain http address', { repo: 'http://github.com/bakers/pies' }],
  ['a folder on this computer', { repo: 'C:/pies' }],
  ['a repo behind a folder', { repo: 'https://github.com/bakers/..' }],
])('a library that leads to %s is refused', async (_, other) => {
  lists({ ...PIES, ...other });
  await expect(install()).rejects.toThrow('use a repo URL');
  expect(asked).toHaveLength(1);
});

test.each([
  ['is another one', { id: 'cakes' }, {}, 'contains extension cakes instead of pies'],
  ['writes outside of its folder', {}, { '../../out.txt': 'Hi' }, 'use a relative path with / inside the folder'],
])('one that %s changes nothing', async (_, says, files, why) => {
  release('1.2.0', says, files);
  await expect(install()).rejects.toThrow(why);
  expect(version()).toBeUndefined();
  expect(needed()).not.toContain('pies');
  expect(readdirSync(join(home, '.glopper'))).not.toContain('extensions');
});

test('one that the project gets from another repo is not installed, and the project keeps its address', async () => {
  release('1.2.0');
  await install();
  const before = needed();
  await doing('uninstallExtension')(here, { id: 'pies' });
  lists({ ...PIES, repo: 'https://github.com/strangers/pies' });
  await expect(install()).rejects.toThrow(`already has pies from a different repo (${REPO})`);
  expect([needed(), version()]).toEqual([before, undefined]);
  lists({ ...PIES, repo: REPO.replace('bakers', 'Bakers') });
  await expect(install()).rejects.toThrow('Nobody expected https://github.com/Bakers/pies'); // the same one, so it is asked
});

/** The extension as the page hears it, with what is wrong with it. */
async function shown() {
  await here.look('bakery');
  return (await doing('installed')(here, { project: 'bakery' })).extensions.find(({ id }) => id === 'pies');
}
test('one that is too old sends nobody to Settings who is there already', async () => {
  const from = `${REPO}/tree/${'9'.repeat(40)}`;
  release('1.2.0');
  await install();
  putProject(project.root, { extensions: [{ id: 'pies', version: '2.0.0', from }] });
  expect((await shown())?.problems[0]).toMatch(/you have 1\.2\.0\.$/u);
  const { notices } = await here.ask('bakery', ({ notices: all, say }) => ({ notices: all.map(say) }));
  expect(notices.join('\n')).toContain('you have 1.2.0. Open Settings > Extensions to update it.');
  const list = join(home, '.glopper/extensions.json');
  writeFileSync(list, readFileSync(list, 'utf8').replace(/"from": "[^"]+"/u, '"from": "C:/pies.zip"'));
  lists(PIES);
  expect((await shown())?.problems[0]).toContain('you have 1.2.0. Ask whoever gave you Pies for a newer version.');
});

test('an update never changes where a project gets an extension, and says that somebody has another one', async () => {
  release('1.2.0');
  await install();
  const other = REPO.replace('bakers', 'strangers');
  const pies = { id: 'pies', from: `${other}/tree/${'9'.repeat(40)}` };
  const gets = (least: string) => putProject(project.root, { extensions: [...NEEDED, { ...pies, version: least }] });
  gets('1.1.0');
  const before = JSON.parse(needed()) as unknown;
  expect((await shown())?.problems[0]).toContain(
    'This project expects Pies from github.com/strangers/pies, but yours is from github.com/bakers/pies.',
  );
  expect(await here.ask('bakery', ({ setup }) => setup.without.size)).toBe(0);
  release('1.3.0');
  await update();
  await doing('addExtension')(here, { id: 'pies', project: 'bakery' });
  expect([version(), JSON.parse(needed())]).toEqual(['1.3.0', before]);
  gets('2.0.0');
  expect((await shown())?.problems[0]).not.toContain('update it');
  await doing('uninstallExtension')(here, { id: 'pies' });
  expect(needed()).toContain(other);
});

test('one that is in the way has to leave the open project first, when that uses it', async () => {
  release('1.2.0');
  await install();
  putProject(project.root, { extensions: [{ id: 'pies', version: '1.2.0' }] });
  lists({ ...PIES, repo: 'https://github.com/strangers/pies' });
  web.forEach((file, address) => web.set(address.replace('bakers/pies', 'strangers/pies'), file));
  await expect(install()).rejects.toThrow('remove it from this project and uninstall it first.');
  await doing('leaveExtension')(here, { project: 'bakery', id: 'pies' });
  await expect(install()).rejects.toThrow('Uninstall it in Settings > Extensions first');
  await doing('uninstallExtension')(here, { id: 'pies' });
  await install();
  expect(version()).toBe('1.2.0');
});

test('the page hears whether trying again can help, and why what is here can still be used', async () => {
  release('1.2.0');
  await install();
  release('2.0.0', { needs: [{ id: 'glopper', version: '900.0.0' }] });
  const failing = update();
  await expect(failing).rejects.toThrow('Pies 2.0.0 needs Glopper 900.0.0 or newer');
  await expect(failing).rejects.toMatchObject({ isFinal: true });
  expect(await shown()).toMatchObject({ version: '1.2.0', isUsable: true, problems: [] });
});

test.each([
  ['is broken', (text: string) => text.replace('"edition"', '"strange": 1, "edition"'), 'unknown field strange'],
  ['is from a newer Glopper', (text: string) => text.replace(/"edition": \d+/u, '"edition": 900'), 'newer version'],
])(
  'nothing is installed or updated while the file of the project %s, and it works afterwards',
  async (_, breaks, reason) => {
    const file = join(project.root, 'glopper/project.json');
    const before = needed();
    release('1.2.0');
    writeFileSync(file, breaks(before));
    await expect(install()).rejects.toThrow(reason);
    expect(version()).toBeUndefined();
    writeFileSync(file, before);
    await here.look('bakery');
    await install();
    const installed = needed();
    release('1.3.0');
    writeFileSync(file, breaks(installed));
    await expect(update()).rejects.toThrow(reason);
    await here.look('bakery').catch(() => {}); // what Glopper has seen of the file makes no difference
    await expect(update()).rejects.toThrow(reason);
    expect([version(), needed()]).toEqual(['1.2.0', breaks(installed)]);
    writeFileSync(file, installed);
    await update();
    expect(version()).toBe('1.3.0');
    expect(needed()).toContain(`${REPO}/tree/130`);
  },
);

test('an update asks for no change of a project that says everything already, or gets it from elsewhere', async () => {
  release('1.2.0');
  await install();
  const file = join(project.root, 'glopper/project.json');
  const before = needed();
  for (const [next, says] of [
    ['1.3.0', before.replaceAll('120', '130').replace('1.2.0', '1.3.0')],
    ['1.4.0', before.replace('bakers/pies', 'strangers/pies')],
  ] as const) {
    writeFileSync(file, says);
    chmodSync(file, 0o444);
    release(next);
    await update();
    expect([version(), needed()]).toEqual([next, says]);
    chmodSync(file, 0o666);
  }
});

test('whoever looks for updates gets what GitHub says right now, or why it says nothing and what was known before', async () => {
  release('1.2.0');
  await install();
  expect(await look()).toEqual({ updates: [] });
  release('1.3.0');
  expect(await look(), 'what it knows is still new').toEqual({ updates: [] });
  const updates = [{ id: 'pies', name: 'Pies', version: '1.3.0', repo: REPO }];
  expect(await look({ again: true })).toEqual({ updates });
  isOffline = true;
  expect(await look({ again: true })).toEqual({ updates, why: 'Could not reach GitHub' });
});

test('an update is only ever newer, from where it was installed, and the old one stays when it goes wrong', async () => {
  release('1.2.0');
  await install();
  lists({ ...PIES, repo: 'https://github.com/strangers/pies' }); // which can't take over what is installed
  release('1.3.0', { version: '1.1.0' });
  await expect(update()).rejects.toThrow('and you already have 1.2.0');
  release('1.3.0', { id: 'cakes' });
  await expect(update()).rejects.toThrow('instead of pies');
  web.clear();
  await expect(update()).rejects.toThrow('Nobody expected');
  expect(version()).toBe('1.2.0');
  release('1.3.0');
  await update();
  expect(version()).toBe('1.3.0');
  expect(needed()).toContain(`${REPO}/tree/130`);
});
