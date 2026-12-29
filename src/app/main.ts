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
import { type Again, begin } from './begin.ts';
import { type Given, quitOthers } from './leaving.ts';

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

app.setName('Glopper'); // the title of every box
app.setPath('userData', join(home, '.glopper/app'));
if (quit === true) app.exit(await quitOthers(home));
else if (app.requestSingleInstanceLock({ named } satisfies Given)) {
  const { promise: begun, resolve: hasBegun } = Promise.withResolvers<Again>();
  // Only once this file has run
  app.once('ready', () => {
    const why = typeof stopped === 'string' ? stopped : undefined;
    void begin({ home, named, isHidden: hidden === true, stopped: why }).then(hasBegun);
  });
  // Also while this one still starts
  app.on('second-instance', (_, [, ...words], _folder, given) => {
    const hear = async () => {
      (await begun)(given ?? {}, words);
    };
    void hear();
  });
} else app.quit();
