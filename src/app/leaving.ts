/** Closes the window and ends the app, but only once Glopper has what somebody wrote in it. */
import { setTimeout as pause } from 'node:timers/promises';
import { app, type BrowserWindow, dialog, ipcMain } from 'electron';
import { servingOn } from '#backend/calls/at-home.ts';
import { tell } from '#ways/tell.ts';
import { UNKEPT } from './bridge.ts';
import type { Keeper } from './keeping.ts';
import { isPage } from './ours.ts';

/** For how long it waits until Glopper has heard it. */
const PATIENCE = 1000;

const quit = () => {
  app.quit();
};

/** Tells Glopper. That one would go on for a while, and nobody could move, delete or replace the folder of the app. */
export function leaveAtEnd(glopper: Keeper): void {
  app.once('will-quit', (event) => {
    event.preventDefault();
    setTimeout(quit, PATIENCE);
    void glopper.leave().finally(quit);
  });
}

const PAUSE = 100;
/** After this long, what Glopper says about it is no longer from before somebody closed the window. */
const SOON = 2000;
/** For how long it waits for Glopper to say something. The installer waits a little longer. */
const LONGEST = 17_000;

/** Why it doesn't close, in words for whoever wants that. */
interface Why {
  readonly message: string;
  readonly detail: string;
}
const unsaved = (detail: string): Why => ({ message: 'Your comment draft could not be saved', detail });
const adding = (file: string): Why => ({
  message: 'A file is still being added',
  detail: `${file} has not finished yet. If you close Glopper now, it won’t be saved.`,
});

/** Whether somebody wants to close it although what they wrote there can't be kept. */
async function isMeant(window: BrowserWindow, why: Why): Promise<boolean> {
  const { response } = await dialog.showMessageBox(window, {
    type: 'warning',
    ...why,
    buttons: ['Keep open', 'Close anyway'],
    defaultId: 0,
    cancelId: 0,
    noLink: true,
  });
  return response === 1;
}

/** Tries until it is closed, or gives why it can't be. `said` is what the page says about that. */
async function closing(window: BrowserWindow, glopper: Keeper, said: () => Why | undefined): Promise<Why | undefined> {
  const began = performance.now();
  let isBack: boolean | undefined;
  const bring = async () => {
    isBack = await glopper.bring();
  };
  void bring();
  while (!window.isDestroyed()) {
    const time = performance.now() - began;
    const why = said();
    if (isBack === false) return unsaved('Glopper stopped running and could not be restarted');
    if (time > SOON && why !== undefined) return why;
    if (time > LONGEST) return unsaved('Glopper is not responding');
    window.close();
    await pause(PAUSE);
  }
  return undefined;
}

/**
 * The page doesn't want to go while Glopper doesn't have what somebody wrote there. Gives what closes the window and says
 * whether that worked, since somebody can still keep it open.
 */
export function closeOnceKept(window: BrowserWindow, home: string, glopper: Keeper): () => Promise<boolean> {
  let isClosing = false;
  let isTrying = false;
  let said: Why | undefined;
  let stays: (() => void) | undefined;

  async function tryAgain(): Promise<void> {
    const why = await closing(window, glopper, () => said);
    if (why === undefined) return;
    if (await isMeant(window, why)) window.destroy(); // without asking the page
    else stays?.();
  }

  ipcMain.on(UNKEPT, ({ senderFrame }, why: unknown, file: unknown) => {
    if (!isPage(home, senderFrame)) return;
    said = typeof why === 'string' ? unsaved(why) : typeof file === 'string' ? adding(file) : undefined;
  });
  window.on('close', () => {
    isClosing = true;
  });
  window.webContents.on('will-prevent-unload', (event) => {
    if (!isClosing) {
      if (glopper.isThere) event.preventDefault(); // it is only loaded again, and hands over what it has
      return;
    }
    isClosing = false;
    if (isTrying) return;
    isTrying = true;
    void tryAgain().finally(() => {
      isTrying = false;
    });
  });
  return () =>
    new Promise((done) => {
      window.once('closed', () => {
        done(true);
      });
      stays = () => {
        done(false);
      };
      window.close();
    });
}

/** What the app that runs gets from another one that was started. */
export interface Given {
  readonly named?: string | undefined;
  /** The process that wants it to close. It says so again and again, since an app that only starts doesn't hear it. */
  readonly quits?: number | undefined;
}

/** For how long the other window can take to save what somebody is writing. */
const LONG = 20_000;

/** How `--quit` ends when the other window is still open, since somebody wants to keep it. The installer knows this number. */
const STILL_OPEN = 3;

/** Closes the app that runs and the Glopper behind it, for the installer. Gives how that ended. */
export async function quitOthers(home: string): Promise<number> {
  const last = performance.now() + LONG;
  // Only one can have this, so once we do, the other one is gone
  while (!app.requestSingleInstanceLock({ quits: process.pid } satisfies Given)) {
    if (performance.now() > last) return STILL_OPEN;
    await pause(PAUSE);
  }
  try {
    await tell(servingOn(home), 'end');
  } catch {
    // Nobody can read where it is. Without the app it ends by itself after a while
  }
  return 0;
}
