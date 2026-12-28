/**
 * Gets a newer Glopper as soon as there is one, and puts it in the place of this one once somebody says so. Whatever goes
 * wrong before that is tried again the next time, without a word to anybody who didn't ask.
 */
import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { app, type BrowserWindow, ipcMain } from 'electron';
import type { NsisUpdater } from 'electron-updater';
import { VERSION } from '#backend/calls/at-home.ts';
import type { Update } from '#calls/app.ts';
import { before as shape, type Before, leaveBefore, takeBefore } from './before.ts';
import { LOOK, RESTART, UNFINISHED, UPDATE } from './bridge.ts';
import { isPage } from './ours.ts';
import { type Download, FROM, isWhole, kept, updater } from './updater.ts';

/** The app starts first. */
const FIRST = 5000;
const EACH = 4 * 60 * 60 * 1000;

/** Why the installer has changed nothing, by what it calls that. Each goes on after the version. */
const STOPPED: Readonly<Record<string, string>> = {
  room: '. There isn’t enough free disk space. Free up some space and try again.',
  use: ' because it was still in use. Close any other programs or terminals using Glopper and try again.',
};
const why = (version: string, stopped = '') =>
  `Couldn’t update Glopper to ${version}${STOPPED[stopped] ?? '. Try again, or download it from https://github.com/porrijjj/glopper/releases'}`;

const damaged = (version: string) =>
  `The downloaded update for Glopper ${version} is missing or corrupted, so it needs to be downloaded again.`;

interface Asking {
  readonly home: string;
  readonly window: BrowserWindow;
  /** Closes the window once everything in it is kept. Gives whether it did. */
  readonly close: () => Promise<boolean>;
  /** What the installer says when it opens this one again. */
  readonly stopped: string | undefined;
}

const ONLINE = 'Make sure you’re connected to the internet and try again.';

/** The newest one. It has a download once that is there. */
type Found = { readonly version: string; readonly download?: Download } | null;
/** One that somebody wanted and didn't get. */
type Failed = Required<Pick<Update, 'version' | 'why'>> | undefined;

const quiet = () => {};

class Updates {
  readonly #its: NsisUpdater;
  readonly #asking: Asking;
  /** The one that the installer didn't install. */
  #stopped: Failed;
  /** The one whose download is no longer good. */
  #damaged: Failed;
  #found: Found = null;
  /** Everybody who asks meanwhile waits for the same answer. */
  #looking: Promise<string | undefined> | undefined;
  #isRestarting = false;

  constructor(its: NsisUpdater, asking: Asking, before: Before | undefined) {
    this.#its = its;
    this.#asking = asking;
    if (before && before.version !== VERSION)
      this.#stopped = { version: before.version, why: why(before.version, asking.stopped) };
    its.on('update-available', ({ version }) => {
      if (version !== this.#found?.version) this.#change({ version }); // the one before is deleted
    });
    its.on('update-downloaded', ({ version, downloadedFile: file, files: [only] }) => {
      this.#damaged = undefined;
      this.#change({ version, download: { file, sha512: only?.sha512 } });
    });
    // The installer of this one is still there after an update, and is large
    its.on('update-not-available', () => {
      this.#stopped = undefined;
      this.#damaged = undefined;
      this.#change(null);
      const folder = kept();
      if (folder !== undefined) rm(folder, { recursive: true, force: true }).catch(quiet);
    });
  }

  get said(): Update | null {
    const failed = this.#damaged ?? this.#stopped;
    if (!this.#found) return failed ? { ...failed, is: 'failed' } : null;
    const { version, download } = this.#found;
    return { version, is: download ? 'ready' : 'coming', ...(failed && { why: failed.why }) };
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
      if (!this.#found || this.#found.download) return `Couldn’t reach GitHub. ${ONLINE}`;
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
    if (!this.#found?.download || this.#isRestarting) return;
    const { version, download } = this.#found;
    this.#isRestarting = true;
    if (!(await isWhole(download))) {
      this.#isRestarting = false;
      this.#damaged = { version, why: damaged(version) };
      this.#change(null);
      await rm(download.file, { force: true }).catch(quiet); // or it would be taken for the new one
      void this.look();
      return;
    }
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
