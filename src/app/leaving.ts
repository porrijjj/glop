/** Closes the window and ends the app, but only once Glopper has what somebody wrote in it. */
import { setTimeout as pause } from 'node:timers/promises';
import { app, type BrowserWindow, dialog, ipcMain, type MessageBoxSyncOptions } from 'electron';
import { z } from 'zod';
import { servedOn, tell } from '#ways/for-app.ts';
import { UNKEPT } from './bridge.ts';
import { isUpdating } from './before.ts';
import type { Keeper } from './keeping.ts';

/** For how long it waits until Glopper has heard it. */
const PATIENCE = 1000;
/** For how long it waits until everything of its own is on the disk. What takes longer is left out. */
const SLOW = 3000;

/** Opens the app again once it has ended, with these words. Without any, it doesn't. */
export type OpenAgain = (words?: readonly string[]) => void;

/**
 * Tells Glopper, which would go on for a while, and nobody could move, delete or replace the folder of the app. It also waits
 * for `keep`, so that everything of its own is on the disk. Whoever opens the app meanwhile gets a new one after that, since
 * only one can run.
 */
export function leaveAtEnd(glopper: Keeper, keep: () => Promise<unknown>): OpenAgain {
  let isLeaving = false;
  let isOver = false;
  let next: readonly string[] | undefined;
  const leave = async () => {
    isLeaving = true;
    await Promise.allSettled([Promise.race([glopper.leave(), pause(PATIENCE)]), Promise.race([keep(), pause(SLOW)])]);
    isOver = true;
    if (next && !isUpdating()) app.relaunch({ args: [...next] }); // an installer opens the next one itself
    app.quit();
  };
  // Several can ask it to quit
  app.on('will-quit', (event) => {
    if (!isOver) event.preventDefault();
    if (!isLeaving) void leave();
  });
  return (words) => {
    next = words;
  };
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
const adding = (file: string, going: 'close Glopper' | 'leave'): Why => ({
  message: 'A file is still being added',
  detail: `${file} has not finished yet. If you ${going} now, it won’t be saved.`,
});

const asks = (why: Why, stay: string, go: string): MessageBoxSyncOptions => ({
  type: 'warning',
  ...why,
  buttons: [stay, go],
  defaultId: 0,
  cancelId: 0,
  noLink: true,
});

/** Whether somebody wants to close it although what they wrote there can't be kept. */
async function isMeant(window: BrowserWindow, why: Why): Promise<boolean> {
  const { response } = await dialog.showMessageBox(window, asks(why, 'Keep open', 'Close anyway'));
  return response === 1;
}

/** Whether the page can be loaded again or go to another project. That is decided right away, so nothing else can happen. */
const canGo = (window: BrowserWindow, file: string | undefined): boolean =>
  file === undefined || dialog.showMessageBoxSync(window, asks(adding(file, 'leave'), 'Stay', 'Leave anyway')) === 1;

const unkept = z.object({ words: z.boolean(), why: z.string().optional(), file: z.string().optional() });
type Unkept = z.infer<typeof unkept>;

/** Why it can't close yet. None while there are words that Glopper has said nothing about, which count for more than a file. */
function whyOf({ words, why, file }: Unkept): Why | undefined {
  if (why !== undefined) return unsaved(why);
  return words || file === undefined ? undefined : adding(file, 'close Glopper');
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
 * whether that worked, since somebody can still keep it open, which `onStay` hears. `isGoing` says whether it closes now.
 */
export function closeOnceKept(window: BrowserWindow, glopper: Keeper, onStay: () => void) {
  let isClosing = false;
  let isTrying = false;
  let said: Unkept | undefined;
  let stays: (() => void) | undefined;

  async function tryAgain(): Promise<void> {
    const why = await closing(window, glopper, () => said && whyOf(said));
    if (why === undefined) return;
    if (await isMeant(window, why)) {
      window.destroy(); // without asking the page
      return;
    }
    onStay();
    stays?.();
  }

  // The window decides right after this whether the page can go, so nothing here may wait. It arrives before that, since a
  // page has one line for all that it says
  ipcMain.on(UNKEPT, ({ senderFrame: frame }, what: unknown) => {
    if (frame !== null && frame.parent === null && glopper.wasAt(frame.origin)) said = unkept.safeParse(what).data;
  });
  window.on('close', () => {
    isClosing = true;
  });
  window.webContents.on('will-prevent-unload', (event) => {
    if (!isClosing) {
      // It is only loaded again, and hands over its words, but no file that is still on its way
      if (glopper.isThere && canGo(window, said?.file)) event.preventDefault();
      return;
    }
    isClosing = false;
    if (isTrying) return;
    isTrying = true;
    void tryAgain().finally(() => {
      isTrying = false;
    });
  });
  const close = () =>
    new Promise<boolean>((done) => {
      window.once('closed', () => {
        done(true);
      });
      stays = () => {
        done(false);
      };
      window.close();
    });
  return { close, isGoing: () => isClosing || isTrying || window.isDestroyed() };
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
    const serving = await servedOn(home);
    if (serving) await tell(serving, 'end');
  } catch {
    // Nobody can read where it is. Without the app it ends by itself after a while
  }
  return 0;
}
