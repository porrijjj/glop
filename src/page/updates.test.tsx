// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest';
import { does, EXAMPLE, glopperWith, project, Refused } from '#page/testing/glopper.ts';
import { soon } from '#page/testing/soon.ts';
import { THEO } from '#page/testing/you.ts';
import { connect } from './data/connect.ts';
import { memory } from './data/memory.ts';
import { openPage } from './open.tsx';

type App = NonNullable<Window['glopper']>;
type Hear = Parameters<App['onUpdate']>[0];

const FLAGS = { id: 'flags', name: 'Flags', version: '1.3.0', repo: 'https://github.com/bakers/flags' };
const FAILED = 'Couldn’t reach GitHub.';
/** A comment on the lanterns that nobody has resolved. */
const OPEN = 'qkbrb4r774';

/** The page in an app that looks for its update with `lookForUpdate`. `press` opens what the button in the header has. */
async function open(lookForUpdate: () => Promise<string | undefined>) {
  const glopper = await glopperWith();
  onTestFinished(glopper.close);
  for (const place of [project, '']) memory.earlier.forget(place, ''); // what pages of other tests have said
  const updates = vi.spyOn(does, 'updates').mockResolvedValue({ updates: [] });
  const { calls, end } = await glopper.start();
  onTestFinished(end);
  const hearing: Hear[] = [];
  let now: Parameters<Hear>[0] = null;
  const app: Pick<App, 'lookForUpdate' | 'onUpdate' | 'unfinished'> = {
    lookForUpdate,
    onUpdate: (hear) => {
      hearing.push(hear);
      hear(now);
      return () => {};
    },
    unfinished: () => Promise.resolve([]),
  };
  vi.stubGlobal('glopper', app);
  const page = document.createElement('div');
  document.body.replaceChildren(page);
  onTestFinished(openPage(page, calls));
  onTestFinished(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  const tell = (update: typeof now) => {
    now = update;
    for (const hear of hearing) hear(update);
  };
  const panel = (name = 'Updates') => page.querySelector(`[popover][aria-label="${name}"]`);
  const press = (label: string, opens = 'Updates') =>
    soon(() => {
      const button = page.querySelector<HTMLElement>(`button[aria-label="${label}"]`);
      expect(button).not.toBeNull();
      button?.click();
      panel(opens)?.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'open' }));
    });
  const close = () => panel()?.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'closed' }));
  return { page, calls, updates, panel, press, close, tell };
}

test('looking for updates starts once, says that Glopper is still downloading, and has the list once it is there', async () => {
  const { promise, resolve } = Promise.withResolvers<string | undefined>();
  const look = vi.fn<App['lookForUpdate']>(() => promise);
  const { page, updates, panel, press, close, tell } = await open(look);
  await press('Check for updates');
  await soon(() => expect(panel()?.textContent).toBe('Checking for updates…'));
  close();
  await soon(() => expect(panel()?.textContent).toBe(''));
  await press('Check for updates');
  tell({ version: '900.0.0', is: 'coming' });
  await soon(() => expect(panel()?.textContent).toContain('Downloading…'));
  expect(panel()?.textContent).not.toContain('up to date');
  expect(look).toHaveBeenCalledTimes(1);
  expect(updates.mock.calls.filter(([, { again }]) => again === true)).toHaveLength(1);
  tell({ version: '900.0.0', is: 'ready' });
  resolve(void 0);
  await soon(() => expect(panel()?.textContent).toContain('Restart to update'));
  expect(page.querySelector('button[aria-label="Updates"]')).not.toBeNull();
});

test('what could not be looked for says so once, with Retry, beside what was found', async () => {
  const { updates, panel, press } = await open(() => Promise.resolve(FAILED));
  updates.mockResolvedValue({ updates: [FLAGS], why: FAILED });
  await press('Check for updates');
  await soon(() => expect(panel()?.textContent).toContain('Retry'));
  expect(panel()?.textContent.split(FAILED)).toHaveLength(2);
  expect(panel()?.textContent).toContain('Flags');
});

test('an update that failed says so at once until somebody knows, stays in the list, and says so again when the next try fails', async () => {
  const { page, panel, press, close, tell } = await open(() => Promise.resolve(FAILED));
  onTestFinished(() => sessionStorage.clear());
  const failed = {
    version: '900.0.0',
    is: 'failed',
    stopped: { version: '900.0.0', why: 'The disk is full.' },
  } as const;
  const toast = () => page.querySelector('.toast');
  tell(failed);
  await soon(() => expect(toast()?.textContent).toBe('Couldn’t update Glopper to 900.0.0The disk is full.'));
  toast()?.querySelector('button')?.click();
  await soon(() => expect(toast()).toBeNull());
  tell({ ...failed, is: 'ready' });
  await press('Updates');
  await soon(() => expect(panel()?.textContent).toContain('The disk is full.'));
  expect(toast()).toBeNull();
  close();
  tell({ version: '900.0.0', is: 'ready' });
  await soon(() => expect(panel()?.textContent).toBe(''));
  tell({ ...failed, is: 'ready' });
  await soon(() => expect(toast()).not.toBeNull());
  await press('Updates');
  await soon(() => expect(toast()).toBeNull());
});

const NOTES = 'Notifications';

test('closing a toast leaves its line in Notifications', async () => {
  const { page, panel, press, tell } = await open(() => Promise.resolve(void 0));
  const toast = () => page.querySelector('.toast');
  tell({ version: '901.0.0', is: 'ready' });
  await soon(() => expect(page.querySelector('button[aria-label="Updates"]')).not.toBeNull());
  tell({ version: '901.0.0', is: 'ready', stopped: { version: '901.0.0', why: 'The disk is full.' } });
  await soon(() => expect(toast()).not.toBeNull());
  toast()?.querySelector('button')?.click();
  await soon(() => expect(toast()).toBeNull());
  await press(NOTES, NOTES);
  await soon(() =>
    expect(panel(NOTES)?.textContent).toContain('EarlierCouldn’t update Glopper to 901.0.0The disk is full.'),
  );
});

test('a download that takes long is under Now with how far it is, and then under Earlier', async () => {
  const { page, panel, press, tell } = await open(() => Promise.resolve(void 0));
  await press(NOTES, NOTES);
  tell({ version: '902.0.0', is: 'coming', got: { bytes: 48 * 2 ** 20, of: 96 * 2 ** 20 } });
  await soon(() => expect(panel(NOTES)?.textContent).toContain('NowDownloading Glopper 902.0.048 of 96 MB'));
  expect(page.querySelector(`button[title="${NOTES}"]`)?.textContent).toContain('50%');
  tell({ version: '902.0.0', is: 'ready' });
  await soon(() => expect(panel(NOTES)?.textContent).toContain('EarlierGlopper 902.0.0 downloaded'));
  expect(panel(NOTES)?.textContent).not.toContain('Now');
});

test('any change that takes long is under Now, whichever page asked for it, and then once under Earlier with how it went', async () => {
  // Both end only when this says so, and it changes nothing else: on a busy computer anything can take long and be listed too
  const [leaving, slow] = [Promise.withResolvers<never>(), Promise.withResolvers<void>()];
  const leave = vi.spyOn(does, 'leaveExtension').mockReturnValue(leaving.promise);
  const { resolve } = does;
  vi.spyOn(does, 'resolve').mockImplementation(async (...all) => {
    await slow.promise;
    return resolve(...all);
  });
  const { calls, panel, press } = await open(() => Promise.resolve(void 0));
  const { client, close } = connect(calls); // as another page
  onTestFinished(() => void close());
  const left = client.leaveExtension.mutate({ id: 'bugs', project });
  await soon(() => expect(leave).toHaveBeenCalled()); // so it is listed first
  const resolved = client.resolve.mutate({ project, name: EXAMPLE.lanterns, by: THEO, comment: OPEN });
  await press(NOTES, NOTES);
  await soon(() =>
    expect(panel(NOTES)?.textContent).toMatch(/^Now.*Removing Bugs from the project.*Saving your change/u),
  );
  leaving.reject(new Refused('The disk is full.'));
  await expect(left).rejects.toThrow('The disk is full.');
  slow.resolve();
  await resolved;
  await soon(() => {
    expect(panel(NOTES)?.textContent).toContain('Couldn’t remove Bugs from the projectThe disk is full.');
    expect(panel(NOTES)?.textContent).toMatch(/^Earlier.*Change saved/u);
  });
  const own = memory.earlier.recall(project, '')?.map(({ title }) => title);
  expect(own?.toSorted()).toEqual(['Change saved', 'Couldn’t remove Bugs from the project']);
  const inAll = memory.earlier.recall('', '')?.map(({ title }) => title);
  expect(inAll).not.toEqual(expect.arrayContaining(['Change saved'])); // or every other project would list it too
});
