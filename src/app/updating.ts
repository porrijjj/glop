/**
 * Gets a newer Glopper as soon as there is one, and puts it in the place of this one once somebody says so. Whatever goes
 * wrong before that is tried again the next time, without a word to anybody who didn't ask.
 */
import { existsSync, readFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { app, type BrowserWindow, ipcMain } from 'electron';
import { NsisUpdater } from 'electron-updater';
import { VERSION } from '#backend/calls/at-home.ts';
import type { Update } from '#calls/app.ts';
import { before as shape, type Before, leaveBefore, takeBefore } from './before.ts';
import { LOOK, RESTART, UNFINISHED, UPDATE } from './bridge.ts';
import { isPage } from './ours.ts';

/** The app starts first. */
const FIRST = 5000;
const EACH = 4 * 60 * 60 * 1000;

/** Where it looks. The build puts this file only into an app that gets installed, so no other one updates itself. */
const FROM = join(process.resourcesPath, 'app-update.yml');

/** Where it keeps what it downloads, in the folder that the same file names. */
function kept(): string | undefined {
  const folder = /^updaterCacheDirName: ([\w-]+)$/mu.exec(readFileSync(FROM, 'utf8'))?.[1];
  const local = process.env['LOCALAPPDATA'];
  return folder === undefined || local === undefined ? undefined : join(local, folder, 'pending');
}

/** Otherwise it would make an ID for this computer and tell it with every question. */
const NOBODY = '00000000-0000-0000-0000-000000000000';

function updater(): NsisUpdater {
  const its = new NsisUpdater();
  Object.defineProperty(its, 'stagingUserIdPromise', { value: { value: Promise.resolve(NOBODY) } });
  its.logger = null;
  its.autoInstallOnAppQuit = false;
  its.disableWebInstaller = true;
  its.disableDifferentialDownload = true; // it would need the installer of this version, which nobody keeps
  return its;
}

/** Why the installer has changed nothing, by what it calls that. Each goes on after the version. */
const STOPPED: Readonly<Record<string, string>> = {
  room: '. There isn’t enough free disk space. Free up some space and try again.',
  use: ' because it was still in use. Close any other programs or terminals using Glopper and try again.',
};
const why = (version: string, stopped = '') =>
  `Couldn’t update Glopper to ${version}${STOPPED[stopped] ?? '. Try again, or download it from https://github.com/porrijjj/glopper/releases'}`;

interface Asking {
  readonly home: string;
  readonly window: BrowserWindow;
  /** Closes the window once everything in it is kept. Gives whether it did. */
  readonly close: () => Promise<boolean>;
  /** What the installer says when it opens this one again. */
  readonly stopped: string | undefined;
}

const ONLINE = 'Make sure you’re connected to the internet and try again.';

/** The newest one. It has a file once it is downloaded. */
type Found = { readonly version: string; readonly file?: string } | null;

const quiet = () => {};

class Updates {
  readonly #its: NsisUpdater;
  readonly #asking: Asking;
  /** Why the last one isn't there. */
  readonly #failed: Pick<Update, 'why'>;
  #found: Found = null;
  /** Everybody who asks meanwhile waits for the same answer. */
  #looking: Promise<string | undefined> | undefined;
  #isRestarting = false;

  constructor(its: NsisUpdater, asking: Asking, before: Before | undefined) {
    this.#its = its;
    this.#asking = asking;
    this.#failed = before && before.version !== VERSION ? { why: why(before.version, asking.stopped) } : {};
    its.on('update-available', ({ version }) => {
      if (version !== this.#found?.version) this.#change({ version }); // the one before is deleted
    });
    its.on('update-downloaded', ({ version, downloadedFile: file }) => {
      this.#change({ version, file });
    });
    // The installer of this one is still there after an update, and is large
    its.on('update-not-available', () => {
      const folder = kept();
      if (folder !== undefined) rm(folder, { recursive: true, force: true }).catch(quiet);
    });
  }

  get said(): Update | null {
    return this.#found && { version: this.#found.version, isReady: this.#found.file !== undefined, ...this.#failed };
  }

  #change(now: Found): void {
    this.#found = now;
    const { window } = this.#asking;
    if (!window.isDestroyed()) window.webContents.send(UPDATE, this.said);
  }

  async #look(): Promise<string | undefined> {
    try {
      const found = await this.#its.checkForUpdates();
      await found?.downloadPromise;
      return undefined;
    } catch {
      if (!this.#found || this.#found.file !== undefined) return `Couldn’t reach GitHub. ${ONLINE}`;
      const { version } = this.#found;
      this.#change(null);
      return `Couldn’t download Glopper ${version}. ${ONLINE}`;
    }
  }

  /** Ends once what it finds is downloaded, and gives why that went wrong. */
  look = (): Promise<string | undefined> => {
    this.#looking ??= this.#look().finally(() => {
      this.#looking = undefined;
    });
    return this.#looking;
  };

  async restart(unfinished: Before['unfinished']): Promise<void> {
    if (this.#found?.file === undefined || this.#isRestarting) return;
    const { version, file } = this.#found;
    if (!existsSync(file)) {
      this.#change(null);
      void this.look();
      return;
    }
    this.#isRestarting = true;
    if (await this.#asking.close()) {
      leaveBefore({ version, unfinished });
      this.#its.once('error', () => {
        app.relaunch(); // Windows didn't start it
      });
      this.#its.install(true, true); // without a window, and it waits until the app has ended, as always when its window is closed
    } else this.#isRestarting = false;
  }
}

/** Gives what the app before this one left. */
export function keepUpdated(asking: Asking): Before | undefined {
  const before = takeBefore();
  const updates = existsSync(FROM) ? new Updates(updater(), asking, before) : undefined;
  ipcMain.on(UPDATE, ({ sender, senderFrame }) => {
    if (updates && isPage(asking.home, senderFrame)) sender.send(UPDATE, updates.said);
  });
  ipcMain.handle(LOOK, ({ senderFrame }) => (isPage(asking.home, senderFrame) ? updates?.look() : undefined));
  ipcMain.handle(RESTART, async ({ senderFrame }, left: unknown) => {
    if (isPage(asking.home, senderFrame)) await updates?.restart(shape.shape.unfinished.parse(left));
  });
  let unfinished = before?.unfinished ?? [];
  ipcMain.handle(UNFINISHED, ({ senderFrame }) => {
    if (!isPage(asking.home, senderFrame)) return [];
    const now = unfinished;
    unfinished = [];
    return now;
  });
  if (updates) {
    const look = () => void updates.look();
    setTimeout(look, FIRST);
    setInterval(look, EACH);
  }
  return before;
}
