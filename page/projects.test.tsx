// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest';
import { projectId } from '#calls/shapes/ids.ts';
import { madeUp } from '#page/made-up/answers.ts';
import { soon } from '#page/made-up/soon.ts';
import { start } from '#page/made-up/start.ts';
import { openPage } from './open.tsx';

type App = NonNullable<Window['glop']>;
type Answers = ReturnType<typeof madeUp>['answers'];

/** The page with these projects on the computer, in the app when somebody can choose a folder. */
async function open(
  projects: Awaited<ReturnType<Answers['projects']>>['projects'],
  chooseFolder?: App['chooseFolder'],
) {
  const { answers } = madeUp(3);
  const { you } = await answers.projects({});
  answers.projects = () => ({ you, projects });
  const { calls, end } = await start(answers);
  onTestFinished(end);
  vi.stubGlobal('glop', chooseFolder && { chooseFolder });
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
  return { page, answers, go, press };
}

const project = (id: string, name: string, state: 'ready' | 'missing' = 'ready') => ({
  id,
  name,
  folder: `games/${id}`,
  state,
});

test('without a project the app starts with one in a folder somebody chooses, and offers to make one there', async () => {
  const chosen = { id: projectId.parse('chosen'), folder: 'games/harbor' };
  const { page, answers, go, press } = await open([], () => Promise.resolve(chosen));
  answers.open = () => ({ project: null });
  const make = vi.spyOn(answers, 'init').mockReturnValue({ version: '1', project: 'harbor', name: 'harbor' });
  await press('Open project');
  await soon(() => expect(page.textContent).toContain('games/harbor is not a glop project yet.'));
  expect(go).not.toHaveBeenCalled();
  await press('Create project here');
  await soon(() => expect(go).toHaveBeenCalledWith('?project=harbor'));
  expect(make).toHaveBeenCalledWith({ project: 'chosen' });
});

test('the menu tells projects with the same name apart, and glop remembers the one somebody picks', async () => {
  const all = [project('saltport', 'Saltport'), project('two', 'Saltport'), project('gone', 'Harbor', 'missing')];
  const { page, answers, go } = await open(all);
  const opened = vi.spyOn(answers, 'open');
  const menu = '[popover][aria-label="Projects"]';
  await soon(() => expect(page.querySelector(menu)).not.toBeNull());
  page.querySelector(menu)?.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'open' }));
  const rows = () => [...page.querySelectorAll(`${menu} nav > div > *`)].map(({ textContent }) => textContent);
  await soon(() => expect(rows()).toEqual(['Saltportgames/saltport', 'Saltportgames/two', 'HarborFolder not found']));
  const links = page.querySelectorAll<HTMLElement>(`${menu} a`);
  expect(links).toHaveLength(2);
  links[1]?.click();
  await soon(() => expect(go).toHaveBeenCalledWith('?project=two'));
  expect(opened).toHaveBeenCalledWith({ project: 'two' });
});
