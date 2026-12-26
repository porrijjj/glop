/**
 * The app: a window of its own for the page. To glop it is one more browser, so it uses the glop that is running or starts
 * the same one as `glop open`, and both can be used side by side.
 *
 *     glop.exe --project FOLDER
 *
 * `--hidden` never shows the window, for tests.
 */
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { app } from 'electron';
import { isProject, knownOn } from '#backend/calls/at-home.ts';
import { home } from '#scripts/home.ts';
import { startServing } from '#ways/open.ts';
import { letChoose } from './choose.ts';
import { shownBy } from './shown.ts';
import { makeWindow } from './window.ts';

/** Electron runs the command as plain Node with this. */
const starts = () => {
  startServing(home, join(import.meta.dirname, '../command/glop.mjs'), { ...process.env, ELECTRON_RUN_AS_NODE: '1' });
};

const { project, hidden } = parseArgs({
  args: process.argv.slice(1),
  options: { project: { type: 'string' }, hidden: { type: 'boolean' } },
  strict: false, // there can be some for Electron itself
}).values;
const named = typeof project === 'string' ? resolve(project) : undefined;

function begin(): Promise<void> {
  const window = makeWindow(home);
  letChoose(home, window);
  const show = shownBy(window, home, starts);
  app.on('window-all-closed', () => {
    app.quit();
  });
  // Somebody started it again. What that one was given comes with it
  app.on('second-instance', (_, _argv, _folder, given) => {
    const other = typeof given === 'object' && given !== null && 'named' in given ? given.named : undefined;
    if (typeof other === 'string') void show(other);
    if (window.isMinimized()) window.restore();
    if (hidden !== true) window.focus();
  });
  if (hidden !== true) window.show();
  return show(named ?? knownOn(home).find(({ folder }) => isProject(folder))?.folder);
}

app.setPath('userData', join(home, '.glop/app'));
if (app.requestSingleInstanceLock({ named })) void app.whenReady().then(begin); // it is only ready once this file has run
else app.quit();
