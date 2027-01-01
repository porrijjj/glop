/** Extensions that need other ones, installed by a click and by a command. */
import { afterEach, beforeEach, expect, test } from 'vitest';
import { Here } from '#backend/calls/here.ts';
import { finding } from '#backend/calls/installed.ts';
import { addLibrary, Outside } from '#backend/calls/libraries.ts';
import { doing } from '#backend/calls/list.ts';
import { needsNow } from '#backend/calls/need.ts';
import { Refused } from '#backend/calls/refusal.ts';
import {
  bakery,
  EXTENSION,
  INSTALLED,
  newProject,
  OURS,
  put,
  putProject,
  remove,
  zipOf,
} from '#backend/calls/sample.ts';
import { command } from '#ways/command.ts';
import { TERMINAL } from '#ways/command/sample.ts';

const LIBRARY = 'https://github.com/bakers/library';
const library = 'bakers/library';
const { format } = EXTENSION;
const glopper = EXTENSION.needs.slice(0, 1);
const AREA = { id: 'area', name: 'Area', kind: 'choice', types: { 'tasks/task': 'saved', 'bugs/bug': 'saved' } };
const BUG = { id: 'bug', name: 'Bug', many: 'Bugs', about: 'Something is wrong.', icon: 'flag' };
const BUGS = { format, id: 'bugs', name: 'Bugs', about: 'Bugs.', version: '1.0.0', needs: glopper, types: [BUG] };
const STORY = { id: 'story', name: 'Story', about: 'The bug is part of it.', kind: 'record', of: ['stories/story'] };
const PLOTS = { id: 'plots', name: 'Plot bugs', kind: 'number' };
const COUNTED = { by: 'stories/story', filter: { 'bugs/area': 'stories/plot' } };
const STORIES = {
  ...BUGS,
  id: 'stories',
  name: 'Stories',
  needs: [...glopper, { id: 'bugs', version: '1.0.0' }],
  types: [{ ...BUG, id: 'story', name: 'Story', many: 'Stories' }],
  properties: [
    { ...STORY, types: { 'bugs/bug': 'saved' } },
    { ...PLOTS, types: { 'stories/story': { count: COUNTED } } },
  ],
  choices: [{ property: 'bugs/area', choices: [{ id: 'plot', name: 'Plot' }] }],
};
type Says = typeof BUGS | typeof STORIES;

let project: ReturnType<typeof bakery>;
let home = '';
let here = new Here([], INSTALLED, '');
let web = new Map<string, string | Buffer | (() => Promise<never>)>();
const world = {
  get: (address: string) => {
    const file = web.get(address);
    if (typeof file === 'function') return file();
    return file === undefined
      ? Promise.reject(new Refused(`Could not get ${address}`))
      : Promise.resolve(Buffer.from(file));
  },
  run: () => Promise.resolve(0),
};
beforeEach(async () => {
  project = bakery();
  home = newProject();
  web = new Map();
  putProject(project.root, { extensions: [] });
  lists('bugs', 'stories');
  await addLibrary(here, LIBRARY);
});
afterEach(() => {
  here.close();
  project.end();
  remove(home);
});

function lists(...ids: string[]): void {
  const extensions = ids.map((id) => ({
    id,
    name: id,
    by: 'Bakers',
    about: id,
    repo: `https://github.com/bakers/${id}`,
  }));
  web.set(`${LIBRARY}/raw/HEAD/library.json`, JSON.stringify({ format: 1, name: 'Bakers', extensions }));
  here.close();
  here = new Here([{ id: 'bakery', folder: project.root }], finding(home, OURS), home, { outside: new Outside(world) });
}
function release(says: Says, other: object = {}): void {
  const extension = {
    ...says,
    properties: says === BUGS ? [{ ...AREA, choices: 'added' }] : STORIES.properties,
    ...other,
  };
  const { id, version } = extension;
  const [repo, commit] = [`https://github.com/bakers/${id}`, version.replaceAll('.', '').padEnd(40, '0')];
  web.set(`${repo}.git/info/refs?service=git-upload-pack`, `003f${commit} refs/tags/v${version}\n0000`);
  web.set(`${repo}/archive/${commit}.zip`, zipOf({ 'extension.json': JSON.stringify(extension) }));
}
const install = (id = 'stories') => doing('installListed')(here, { library, id, project: 'bakery' });
const uninstall = (id: string) => doing('uninstallExtension')(here, { id });
const leave = (id: string) => doing('leaveExtension')(here, { project: 'bakery', id });
const listed = () => needsNow(here, 'bakery');
/** Those that somebody installed. */
const onComputer = () =>
  here.installed.extensions.flatMap(({ id, version, origin }) =>
    origin === 'Glopper' ? [] : `${id} ${version ?? ''}`,
  );
const notices = async () => {
  await here.look('bakery');
  return here.ask('bakery', ({ notices: all, say }) => all.map(say).join('\n'));
};
const type = async (...argv: string[]) =>
  (await command(argv, { ...TERMINAL, ...world, folder: project.root, home }, finding(home, OURS))).text;

test('what an extension needs comes with it, and its types, properties and choices can be used', async () => {
  release(BUGS);
  release(STORIES);
  expect(await install()).toEqual({ name: 'Stories', version: '1.0.0', also: ['Bugs'] });
  expect(await listed()).toMatchObject([
    {
      id: 'bugs',
      version: '1.0.0',
      from: 'https://github.com/bakers/bugs/tree/1000000000000000000000000000000000000000',
    },
    {
      id: 'stories',
      version: '1.0.0',
      from: 'https://github.com/bakers/stories/tree/1000000000000000000000000000000000000000',
    },
  ]);
  expect(await notices()).not.toMatch(/bugs|stories/iu);
  const names = ['add', 'bugs/bug', 'Crash', '--bugs/area', 'Plot', '--requested-by', 'Ann', '--by', 'Ann'];
  await type('you', '--as', 'Ann');
  expect(await type(...names)).toContain('Crash (Bug');
  expect(await type('add', 'stories/story', 'Harbor', '--requested-by', 'Ann', '--by', 'Ann')).toContain('Harbor');
  expect(await type('set', 'Crash', '--stories/story', 'Harbor', '--by', 'Ann')).toContain('Crash');
  expect(await type('show', 'Crash')).toMatch(/Area: Plot[^]*Story: [^\n]*Harbor/u);
  expect(await type('show', 'Harbor')).toContain('Plot bugs: 1');

  await expect(leave('bugs')).rejects.toThrow('Bugs can’t be removed from this project because Stories needs it');
  await expect(uninstall('bugs')).rejects.toThrow('Bugs can’t be uninstalled because Stories needs it');
  expect(await type('uninstall', 'stories', '--from-project')).toBe(
    'Removed stories from this project. It remains installed on this computer\n' +
      'Still used by 1 bug, 1 story. Run glopper install stories to add it again',
  );
  await leave('bugs');
  await uninstall('stories');
  await uninstall('bugs');
  expect([await listed(), onComputer()]).toEqual([[], []]);
});

test('one that is too old is updated from where it is, and one that nobody can get refuses the other', async () => {
  release(BUGS);
  await install('bugs');
  release(STORIES, { needs: [...glopper, { id: 'bugs', version: '1.1.0' }] });
  await expect(install()).rejects.toThrow('only has Bugs 1.0.0, and Stories needs 1.1.0 or newer');
  release(BUGS, { version: '1.2.0', properties: [] });
  await expect(install()).rejects.toThrow('extension bugs has no property area');
  expect(onComputer()).toEqual(['bugs 1.0.0']);
  release(BUGS, { version: '1.2.0' });
  await install();
  expect(onComputer()).toEqual(['bugs 1.2.0', 'stories 1.0.0']);
  expect(await listed()).toMatchObject([{ id: 'bugs', version: '1.2.0' }, { id: 'stories' }]);

  await uninstall('stories');
  await uninstall('bugs');
  lists('stories');
  // The project has an address for it, but no library lists it, so no click gets it
  await expect(install()).rejects.toThrow('Stories needs extension bugs 1.1.0 or newer, which isn’t installed');
  expect(onComputer()).toEqual([]);
});

test('one that came along stays when its install fails and another one needs it by then', async () => {
  const own = newProject();
  put(own, 'extension.json', JSON.stringify(STORIES));
  const pier = { ...BUGS, id: 'pier', name: 'Pier', types: [] };
  const more = [...glopper, ...['bugs', 'plums', 'rope'].map((id) => ({ id, version: '1.0.0' }))];
  lists('bugs', 'plums', 'rope', 'pier');
  release(BUGS);
  release({ ...pier, id: 'plums' }, { properties: [] });
  release(pier, { properties: [], needs: more });
  web.set('https://github.com/bakers/rope.git/info/refs?service=git-upload-pack', async () => {
    await type('install', own);
    throw new Refused('The rope is lost');
  });
  await expect(install('pier')).rejects.toThrow('The rope is lost');
  expect(onComputer()).toEqual(['bugs 1.0.0', 'stories 1.0.0']);
  expect(await type('extensions', 'stories')).not.toContain('needs');
  remove(own);
});

test('two that need each other are refused, and when they come to that later, each can still go', async () => {
  release(BUGS, { needs: [...glopper, { id: 'stories', version: '1.0.0' }] });
  release(STORIES);
  await expect(install()).rejects.toThrow('Stories and Bugs need each other');
  expect([await listed(), onComputer()]).toEqual([[], []]);

  const folders = [newProject(), newProject()] as const;
  const [bugs, stories] = folders;
  put(bugs, 'extension.json', JSON.stringify({ ...BUGS, properties: [{ ...AREA, choices: 'added' }] }));
  put(stories, 'extension.json', JSON.stringify(STORIES));
  await type('install', bugs);
  await type('install', stories);
  put(bugs, 'extension.json', JSON.stringify({ ...BUGS, needs: [...glopper, { id: 'stories', version: '1.0.0' }] }));
  await leave('bugs');
  await uninstall('bugs');
  expect([await listed(), onComputer()]).toMatchObject([[{ id: 'stories' }], ['stories 1.0.0']]);
  folders.forEach(remove);
});

test('a project without one that another needs says so, and glopper install gets it', async () => {
  const [bugs, stories] = [newProject(), newProject()];
  put(bugs, 'extension.json', JSON.stringify({ ...BUGS, properties: [{ ...AREA, choices: 'added' }] }));
  put(stories, 'extension.json', JSON.stringify(STORIES));
  lists();
  expect(await type('install', stories)).toContain(
    'Stories needs extension bugs 1.0.0 or newer, which isn’t installed',
  );
  await type('install', bugs);
  expect(await type('install', stories)).toContain('Added Stories 1.0.0 (stories) to this project');
  putProject(project.root, { extensions: (await listed()).slice(1) });
  const why = 'Stories needs Bugs, which isn’t added to this project.';
  expect(await notices()).toContain(`${why} Open Settings > Extensions to add it.`);
  expect(await type('extensions')).toMatch(/Missing: Bugs 1\.0\.0 [^\n]*used by 1 extension/u);
  expect(await type('install')).toContain('Added Bugs 1.0.0 (bugs) to this project');
  expect(await listed()).toMatchObject([{ id: 'stories' }, { id: 'bugs' }]);
  expect(await notices()).not.toContain(why);
  put(bugs, 'extension.json', JSON.stringify({ ...BUGS, version: '0.9.0', properties: [] }));
  expect(await type('extensions', 'stories')).toContain('Stories needs Bugs 1.0.0 or newer, and you have 0.9.0');
  [bugs, stories].forEach(remove);
});

test.each([
  [
    { properties: [{ ...AREA, choices: [{ id: 'ui', name: 'UI' }] }] },
    {},
    'bugs/area: this property does not accept more choices',
  ],
  [{ properties: [] }, {}, 'extension bugs has no property area'],
  [{}, { properties: [{ ...STORY, types: { 'bugs/flaw': 'saved' } }] }, 'Story: unknown type bugs/flaw. Use bugs/bug'],
  [{}, { needs: glopper }, 'Choices for bugs/area: add bugs to needs first'],
])('a name of another extension has to be right: %j %j', async (bugs, stories, why) => {
  release(BUGS, bugs);
  release(STORIES, stories);
  await expect(install()).rejects.toThrow(why);
  expect([await listed(), onComputer()]).toEqual([[], []]);
});
