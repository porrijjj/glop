import { textsIn } from '#backend/files/sample.ts';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { alone } from '#backend/files/lock.ts';
import { busyDisk } from '#backend/files/sample-disk.ts';
import { setTheme } from '#backend/files/settings.ts';
import { Asking } from './ask-all.ts';
import { keepsFor, know, knownOn, servingOn, themeOn } from './at-home.ts';
import { Here } from './here.ts';
import { finding } from './installed.ts';
import { bakery, EXTENSION, newProject, put, putProject, remove, TASKS } from './sample.ts';

let [home, cafe] = ['', ''];
let project: ReturnType<typeof bakery>;
beforeEach(() => {
  [home, cafe] = [newProject(), newProject()];
  project = bakery();
  putProject(cafe, { name: 'Cafe' });
});
afterEach(() => {
  project.end();
  [home, cafe].forEach(remove);
});
const save = (name: string, says: string) => {
  put(home, `.glopper/${name}.json`, says);
};
const saved = (name: string) => textsIn(home).text(`.glopper/${name}.json`);

const NEWER = '{"format": 2, "new": true}';
const NOT_THIS = 'requires a newer version of Glopper; update Glopper';

test.each([
  [NEWER, /requires a newer version of Glopper; update Glopper$/u],
  ['{"format": 0, "old": true}', /uses an older format that this version of Glopper cannot read$/u],
  ['[]', /missing format; expected format 1$/u],
  ['{"format": 1, ', /not valid JSON\. Fix it or delete it to start fresh$/u],
])('a file of the home folder that says %s stays as it is, and only a broken one may be deleted', async (says, why) => {
  save('projects', says);
  save('serve', says);
  expect(knownOn(home).why).toMatch(why);
  await expect(servingOn(home)).rejects.toThrow(why);
  await know(home, cafe);
  expect([saved('projects'), saved('serve')]).toEqual([says, says]);
});

test('without the lists of the home folder everything goes on that does not need them', async () => {
  put(home, 'cakes/extension.json', JSON.stringify(EXTENSION));
  save('extensions', JSON.stringify({ format: 1, extensions: [{ id: 'cakes', folder: `${home}/cakes` }] }));
  await know(home, cafe);
  const before = [saved('projects'), saved('extensions')] as const;
  save('projects', NEWER);
  save('extensions', NEWER);
  const here = new Here(knownOn(home).saved, finding(home, [TASKS]), home);
  const id = await here.remember(project.root);
  const asking = new Asking(here, id);
  try {
    await asking.you({ name: 'Zoe', project: undefined });
    const { projects, notices } = await asking.projects();
    expect(projects.map((one) => one.name)).toEqual(['Bakery']);
    expect(notices).toEqual([expect.stringContaining(`projects.json: ${NOT_THIS}`)]);
    await asking.add({ type: 'task', name: 'Grind beans', properties: { 'requested-by': 'Zoe' } });
    const asset = asking.set({ name: 'Lantern lantern-0', description: 'Red' });
    await expect(asset).rejects.toThrow(`extensions.json: ${NOT_THIS}`);
    expect((await asking.project()).notices.join('\n')).not.toContain('isn’t installed');

    save('projects', before[0]);
    save('extensions', before[1]);
    const now = await asking.projects();
    expect([now.projects.map((one) => one.name), now.notices]).toEqual([['Bakery', 'Cafe'], []]);
    await asking.set({ name: 'Lantern lantern-0', description: 'Red' });
  } finally {
    here.close();
  }
});

test('a project off the list is closed and stays as it is, also without its folder, and opening it puts it back', async () => {
  const here = new Here([await know(home, project.root), await know(home, cafe)], finding(home, [TASKS]), home);
  const [bakeryId = '', cafeId = ''] = here.ids;
  const asking = new Asking(here, cafeId);
  const names = async () => (await asking.projects()).projects.map((one) => one.name);
  try {
    await asking.project(); // so it is open
    const before = textsIn(cafe).text('glopper/project.json');
    await asking.forget({ project: cafeId });
    await asking.forget({ project: cafeId }); // another window did that already
    expect(await names()).toEqual(['Bakery']);
    expect(here.open).not.toContain(cafeId);
    expect(knownOn(home).saved.map(({ id }) => id)).toEqual([bakeryId]);
    expect(textsIn(cafe).text('glopper/project.json')).toBe(before);

    await here.remember(cafe);
    expect(await names()).toEqual(['Cafe', 'Bakery']);
    remove(cafe);
    await asking.forget({ project: cafeId });
    expect(await names()).toEqual(['Bakery']);
  } finally {
    here.close();
  }
});

test('of two saves right after each other the last one stays, and everything else goes on until the disk is done', async () => {
  const here = new Here([{ id: 'bakery', folder: project.root }], finding(home, [TASKS]), home);
  const asking = new Asking(here, 'bakery');
  const disk = busyDisk();
  try {
    const both = [setTheme(keepsFor(home), 'dark'), setTheme(keepsFor(home), 'light')];
    await vi.waitFor(() => {
      expect(disk.waiting()).toBe(1);
    });
    expect((await asking.projects()).notices).toEqual([]);
    expect(await themeOn(home)).toBe('system');
    disk.letGo();
    await Promise.all(both);
    expect(await themeOn(home)).toBe('light');
  } finally {
    disk.letGo();
    here.close();
  }
});

test('whoever reads a file all the time never keeps it from being saved', async () => {
  const reading = Array.from({ length: 4 }, async () => {
    for (let times = 0; times < 300; times += 1) await themeOn(home);
  });
  for (const theme of Array.from({ length: 5 }, () => ['dark', 'light'] as const).flat())
    expect(await setTheme(keepsFor(home), theme)).toBe(theme);
  await Promise.all(reading);
});

test('a save gives up and says so when another program never lets go, and the next one works again', async () => {
  const stuck = Promise.withResolvers<void>();
  const other = alone(home, 'settings', { work: () => stuck.promise });
  vi.useFakeTimers({ toFake: ['performance', 'setTimeout'] });
  try {
    const saving = setTheme(keepsFor(home), 'dark');
    const ends = vi.fn<() => void>();
    saving.then(ends, ends);
    vi.advanceTimersByTime(29_000); // at once, since each try in between takes a moment
    await vi.advanceTimersByTimeAsync(500);
    expect(ends).not.toHaveBeenCalled();
    await Promise.all([expect(saving).rejects.toThrow('settings.db'), vi.advanceTimersByTimeAsync(1000)]);
  } finally {
    vi.useRealTimers();
    stuck.resolve();
    await other;
  }
  expect(await setTheme(keepsFor(home), 'dark')).toBe('dark');
});

test('while nobody can read who you are, a project can be read and nobody becomes a new person', async () => {
  const here = new Here([{ id: 'bakery', folder: project.root }], finding(home, [TASKS]), home);
  const asking = new Asking(here, 'bakery');
  try {
    save('you', '{');
    const { you, notices } = await asking.project();
    expect([you, notices[0]]).toEqual([null, expect.stringContaining('instead of deleting it')]);
    await expect(asking.you({ name: 'Theo' })).rejects.toThrow('you.json: not valid JSON');
    await expect(asking.projects()).rejects.toThrow('you.json: not valid JSON');
    expect(saved('you')).toBe('{');
  } finally {
    here.close();
  }
});
