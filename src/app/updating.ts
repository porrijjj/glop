/**
 * Gets a newer Glopper as soon as there is one, and puts it in the place of this one once somebody says so. Whatever goes
 * wrong before that is tried again the next time, without a word.
 */
import { existsSync, readFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { app, type BrowserWindow, ipcMain } from 'electron';
import { NsisUpdater } from 'electron-updater';
import { VERSION } from '#backend/calls/at-home.ts';
import type { Update } from '#calls/app.ts';
import { before as shape, type Before, leaveBefore, takeBefore } from './before.ts';
import { RESTART, UNFINISHED, UPDATE } from './bridge.ts';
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

const why = (version: string) =>
  `Could not update Glopper to ${version}. Try again, or download it from https://github.com/porrijjj/glopper/releases`;

interface Asking {
  readonly home: string;
  readonly window: BrowserWindow;
  /** Closes the window once everything in it is kept. Gives whether it did. */
  readonly close: () => Promise<boolean>;
}

/** The one that is downloaded. */
type Ready = { readonly version: string; readonly file: string } | null;

const quiet = () => {};

class Updates {
  readonly #its: NsisUpdater;
  readonly #asking: Asking;
  /** Why the last one isn't there. */
  readonly #failed: Pick<Update, 'why'>;
  #ready: Ready = null;
  #isRestarting = false;

  constructor(its: NsisUpdater, asking: Asking, before: Before | undefined) {
    this.#its = its;
    this.#asking = asking;
    this.#failed = before && before.version !== VERSION ? { why: why(before.version) } : {};
    its.on('update-available', ({ version }) => {
      if (version !== this.#ready?.version) this.#change(null); // the one before is deleted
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
    return this.#ready && { version: this.#ready.version, ...this.#failed };
  }

  #change(now: Ready): void {
    this.#ready = now;
    const { window } = this.#asking;
    if (!window.isDestroyed()) window.webContents.send(UPDATE, this.said);
  }

  look = (): void => {
    this.#its.checkForUpdates().then((found) => found?.downloadPromise?.catch(quiet), quiet);
  };

  async restart(unfinished: Before['unfinished']): Promise<void> {
    if (!this.#ready || this.#isRestarting) return;
    const { version, file } = this.#ready;
    if (!existsSync(file)) {
      this.#change(null);
      this.look();
      return;
    }
    this.#isRestarting = true;
    const { search, hash } = new URL(this.#asking.window.webContents.getURL());
    if (await this.#asking.close()) {
      leaveBefore({ version, search, hash, unfinished });
      this.#its.once('error', () => {
        app.relaunch(); // Windows didn't start it
      });
      this.#its.install(false, true); // which waits until the app has ended, as always when its window is closed
    } else this.#isRestarting = false;
  }
}

/** Gives what the app before this one left. */
export function keepUpdated(asking: Asking): Before | undefined {
  const before = takeBefore();
  const updates = existsSync(FROM) ? new Updates(updater(), asking, before) : undefined;
  ipcMain.on(UPDATE, ({ sender, senderFrame }) => {
    if (isPage(asking.home, senderFrame)) sender.send(UPDATE, updates?.said ?? null);
  });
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
    setTimeout(updates.look, FIRST);
    setInterval(updates.look, EACH);
  }
  return before;
}
