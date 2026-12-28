/** Closes Glopper for the installer of an update and starts that one. */
import { dirname } from 'node:path';
import { app, type BrowserWindow } from 'electron';
import type { NsisUpdater } from 'electron-updater';
import { type Before, leaveBefore } from './before.ts';
import { smallWindow } from './small-window.ts';

export interface Closing {
  readonly window: BrowserWindow;
  /** Closes the window once everything in it is kept. Gives whether it did. */
  readonly close: () => Promise<boolean>;
}

/** Ends without an update when somebody keeps Glopper open. */
export async function install(its: NsisUpdater, { window, close }: Closing, file: string, before: Before) {
  const small = smallWindow(window, dirname(file));
  if (!(await close())) {
    small.drop();
    return;
  }
  small.show();
  leaveBefore(before);
  its.once('error', () => {
    app.relaunch(); // Windows didn't start it
  });
  its.install(true, true); // without a window, and it waits until the app has ended, as always when its window is closed
}
