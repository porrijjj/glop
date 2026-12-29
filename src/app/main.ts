/**
 * The app: a window of its own for the page. To Glopper it is one more browser, so it uses the Glopper that is running
 * or starts the same one as `glopper open`, and both can be used side by side.
 *
 *     glopper.exe --project FOLDER
 *
 * `--hidden` never shows the window, for tests. `--quit` closes the one that runs and shows nothing. `--not-updated` is why the
 * installer opens this one again and not a newer one.
 */
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { app } from 'electron';
import { home } from '#scripts/home.ts';
import { letAsk } from './asks.ts';
import { Keeper } from './keeping.ts';
import { closeOnceKept, type Given, leaveAtEnd, quitOthers } from './leaving.ts';
import { shownBy } from './shown.ts';
import { keepUpdated } from './updating.ts';
import { makeWindow } from './window.ts';

const {
  project,
  hidden,
  quit,
  'not-updated': stopped,
} = parseArgs({
  args: process.argv.slice(1),
  options: {
    project: { type: 'string' },
    hidden: { type: 'boolean' },
    quit: { type: 'boolean' },
    'not-updated': { type: 'string' },
  },
  strict: false, // there can be some for Electron itself
}).values;
const named = typeof project === 'string' ? resolve(project) : undefined;

function begin(): void {
  const window = makeWindow(home);
  letAsk(home, window);
  const glopper = new Keeper(home);
  const close = closeOnceKept(window, home, glopper);
  const before = keepUpdated({ home, window, close, stopped: typeof stopped === 'string' ? stopped : undefined });
  const { show, keep } = shownBy(window, home, glopper);
  leaveAtEnd(glopper, keep);
  app.on('window-all-closed', () => {
    app.quit();
  });
  let quitting: number | undefined;
  // Somebody started it again. What that one was given comes with it
  app.on('second-instance', (_, _argv, _folder, given) => {
    const { named: other, quits } = (given ?? {}) as Given;
    if (quits !== undefined) {
      if (quits !== quitting) app.quit(); // once for each, so whoever keeps it open isn't asked again
      quitting = quits;
      return;
    }
    if (other !== undefined) void show(other);
    if (window.isMinimized()) window.restore();
    if (hidden !== true) window.focus();
  });
  if (hidden !== true) window.show();
  void show(before ? undefined : named); // after an update it goes on where it was
}

app.setName('Glopper'); // the title of every box
app.setPath('userData', join(home, '.glopper/app'));
if (quit === true) app.exit(await quitOthers(home));
else if (app.requestSingleInstanceLock({ named } satisfies Given)) app.once('ready', begin); // which is only once this file has run
else app.quit();
