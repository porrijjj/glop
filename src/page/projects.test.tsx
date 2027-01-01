// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest';
import { projectId } from '#calls/shapes/ids.ts';
import { does, glopperWith, Refused } from '#page/testing/glopper.ts';
import { soon } from '#page/testing/soon.ts';
import { openPage } from './open.tsx';

type App = NonNullable<Window['glopper']>;

/** The page with these projects on the computer, in the app when somebody can choose a folder. */
async function open(
  projects: Awaited<ReturnType<typeof does.projects>>['projects'],
  chooseFolder?: App['chooseFolder'],
) {
  const glopper = await glopperWith();
  onTestFinished(glopper.close);
  const { projects: all } = does;
  vi.spyOn(does, 'projects').mockImplementation(async (...asked) => ({ ...(await all(...asked)), projects }));
  const opened = vi.spyOn(does, 'open').mockResolvedValue({ project: null });
  const make = vi.spyOn(does, 'init').mockResolvedValue({ version: '1', project: 'harbor', name: 'harbor' });
  const { calls, end } = await glopper.start();
  onTestFinished(end);
  vi.stubGlobal(
    'glopper',
    chooseFolder && { chooseFolder, onUpdate: () => () => {}, unfinished: () => Promise.resolve([]) },
  );
  const go = vi.spyOn(location, 'assign').mockReturnValue();
  location.hash = '';
  const page = document.createElement('div');
  document.body.replaceChildren(page);
  onTestFinished(openPage(page, calls));
  onTestFinished(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  const press = (name: string) =>
    soon(() => {
      const button = [...page.querySelectorAll('button')].find(({ textContent }) => textContent === name);
      expect(button).toBeDefined();
      button?.click();
    });
  return { page, opened, make, go, press };
}

const project = (id: string, name: string, state: 'ready' | 'missing' | 'closed' = 'ready') => ({
  id,
  name,
  folder: `games/${id}`,
  state,
});

test('without a project the app starts with one in a folder somebody chooses, and offers to make one there', async () => {
  const chosen = { id: projectId.parse('chosen'), folder: 'games/harbor' };
  const { page, make, go, press } = await open([], () => Promise.resolve(chosen));
  const prompt = () => page.querySelector('[role=alertdialog]');
  await press('Open project');
  await soon(() => expect(prompt()?.textContent).toContain('Create a new project in games/harbor?'));
  expect(go).not.toHaveBeenCalled();
  make.mockRejectedValueOnce(new Refused('The folder is locked'));
  await press('Create project');
  await soon(() => expect(prompt()?.textContent).toContain('The folder is locked'));
  await press('Create project');
  await soon(() => expect(go).toHaveBeenCalledWith('?project=harbor'));
  expect(make).toHaveBeenCalledWith(expect.anything(), { project: 'chosen' });
});

test('the menu tells projects with the same name apart, and Glopper remembers the one somebody picks', async () => {
  const others = [project('gone', 'Harbor', 'missing'), project('shut', 'Pier', 'closed')];
  const all = [project('saltport', 'Saltport'), project('two', 'Saltport'), ...others];
  const { page, opened, go } = await open(all);
  opened.mockResolvedValue({ project: 'two' });
  const menu = '[popover][aria-label="Projects"]';
  await soon(() => expect(page.querySelector(menu)).not.toBeNull());
  page.querySelector(menu)?.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'open' }));
  const rows = () => [...page.querySelectorAll(`${menu} nav > div > *`)].map(({ textContent }) => textContent);
  const known = ['Saltportgames/saltport', 'Saltportgames/two', 'HarborFolder not found', 'PierCan’t open folder'];
  await soon(() => expect(rows()).toEqual(known));
  const links = page.querySelectorAll<HTMLElement>(`${menu} a`);
  expect(links).toHaveLength(2);
  links[1]?.click();
  await soon(() => expect(go).toHaveBeenCalledWith('?project=two'));
  expect(opened).toHaveBeenCalledWith(expect.anything(), { project: 'two' });
});

test('the menu takes any project but the open one off the list at once, and says so when that fails', async () => {
  const all = [project('saltport', 'Saltport'), project('two', 'Harbor'), project('gone', 'Pier', 'missing')];
  const answer = Promise.withResolvers<Record<string, never>>();
  const forget = vi.spyOn(does, 'forget').mockReturnValue(answer.promise);
  const { page } = await open(all);
  const menu = '[popover][aria-label="Projects"]';
  await soon(() => expect(page.querySelector(menu)).not.toBeNull());
  page.querySelector(menu)?.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'open' }));
  const buttons = () => [...page.querySelectorAll<HTMLElement>(`${menu} button`)];
  const labels = () => buttons().map((one) => one.getAttribute('aria-label'));
  await soon(() => expect(labels()).toEqual(['Remove Harbor from the list', 'Remove Pier from the list']));
  buttons()[1]?.click();
  await soon(() => expect(page.querySelector(menu)?.textContent).not.toContain('Pier'));
  await soon(() => expect(forget).toHaveBeenCalledWith(expect.anything(), { project: 'gone' }));
  answer.reject(new Refused('The list is locked'));
  await soon(() => expect(page.textContent).toContain('Pier could not be removed from the list'));
  await soon(() => expect(labels()).toHaveLength(2));
});

test('while a project is read the page says how far Glopper is, and what is open stays when it comes', async () => {
  const isRead = Promise.withResolvers<void>();
  const { watch } = does;
  vi.spyOn(does, 'watch').mockImplementation(async function* reads(...asked) {
    yield { project: projectId.parse('saltport'), version: null, read: 0.42 };
    await isRead.promise;
    yield* watch(...asked);
  });
  const { page } = await open([project('saltport', 'Saltport'), project('two', 'Harbor')]);
  const menu = '[popover][aria-label="Projects"]';
  const rows = () => [...page.querySelectorAll(`${menu} a`)];
  await soon(() => expect(page.querySelector('main')?.textContent).toContain('Loading Saltport… 42%'));
  page.querySelector(menu)?.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'open' }));
  await soon(() => expect(rows()).toHaveLength(2));
  const [first] = rows();
  location.hash = '#work/all?over=settings/library';
  const search = () => page.querySelector<HTMLInputElement>('dialog input');
  await soon(() => expect(search()).not.toBeNull());
  const typedIn = search();
  isRead.resolve();
  await soon(() => expect(page.querySelector('main [aria-busy]')).toBeNull());
  expect(rows()[0]).toBe(first);
  expect(search()).toBe(typedIn);
});
