/**
 * Gets a newer Glopper as soon as there is one, and puts it in the place of this one once somebody says so. Whatever goes
 * wrong before that is tried again the next time, without a word to anybody who didn't ask.
 */
import { rm } from 'node:fs/promises';
import { setTimeout as pause } from 'node:timers/promises';
import { ipcMain } from 'electron';
import { VERSION } from '#ways/for-app.ts';
import type { Update } from '#calls/app.ts';
import { before as shape, type Before } from './before.ts';
import { LOOK, RESTART, STOP_WAITING, UNFINISHED, UPDATE } from './bridge.ts';
import { type Closing, giveUp, install } from './installing.ts';
import { isPage } from './ours.ts';
import { type Download, dropKept, isWhole, updater } from './updater.ts';

/** The app starts first. */
const FIRST = 5000;
const EACH = 4 * 60 * 60 * 1000;
/** Somebody can press twice within this. */
const TWICE = 500;
const PAUSE = 100;

/** Why the installer has changed nothing, by what it calls that. */
const STOPPED: Readonly<Record<string, string>> = {
  room: 'There isn’t enough free disk space. Free up some space and try again.',
  use: 'Glopper was still in use. Close any other programs or terminals using it and try again.',
};
const UNKNOWN = 'Try again, or download it from https://github.com/porrijjj/glopper/releases';

const whyOf = (stopped = '') => STOPPED[stopped] ?? UNKNOWN;

const damaged = (version: string) =>
  `The downloaded update for Glopper ${version} is missing or corrupted, so it needs to be downloaded again.`;

interface Asking extends Closing {
  readonly home: string;
  /** What the installer says when it opens this one again. */
  readonly stopped: string | undefined;
  /** What the app before this one left. */
  readonly before: Before | undefined;
  /** Whether it can be updated. */
  readonly isInstalled: boolean;
}

const ONLINE = 'Make sure you’re connected to the internet and try again.';

/** The newest one. It has a download once that is there, and until then what it has `got` of it. */
type Found = { readonly version: string; readonly got?: Update['got']; readonly download?: Download } | null;
/** One that somebody wanted and didn't get. */
type Failed = Update['stopped'];

type Its = ReturnType<typeof updater>;
const quiet = () => {};

class Updates {
  readonly #its: Its;
  readonly #asking: Asking;
  /** The one that the installer didn't install. */
  #stopped: Failed;
  /** The one whose download is no longer good. */
  #damaged: Failed;
  #found: Found = null;
  /** Everybody who asks meanwhile waits for the same answer. */
  #looking: Promise<string | undefined> | undefined;
  #isRestarting = false;
  #isWaiting = false;
  /** Whether it looked while one was going in. What it found then counts only if that one doesn't get in. */
  #isBehind = false;

  constructor(its: Its, asking: Asking) {
    this.#its = its;
    this.#asking = asking;
    const { before } = asking;
    if (before && before.version !== VERSION) this.#stopped = { version: before.version, why: whyOf(asking.stopped) };
    its.on('update-available', ({ version }) => {
      if (!this.#isRestarting && version !== this.#found?.version) this.#change({ version }); // the one before gets deleted
    });
    its.on('download-progress', ({ transferred: bytes, total: of }) => {
      if (this.#found && !this.#found.download && bytes < of) this.#change({ ...this.#found, got: { bytes, of } });
    });
    its.on('update-downloaded', ({ version, downloadedFile: file, files: [only] }) => {
      this.#damaged = undefined;
      this.#change({ version, download: { file, sha512: only?.sha512 } });
    });
    // The installer of this one is still there after an update, and is large
    its.on('update-not-available', () => {
      if (this.#isRestarting) return;
      this.#stopped = undefined;
      this.#damaged = undefined;
      this.#change(null);
      void dropKept().catch(quiet);
    });
  }

  get said(): Update | null {
    const last = this.#damaged ?? this.#stopped;
    const wrong = {
      ...(this.#damaged && { why: this.#damaged.why }),
      ...(this.#stopped && { stopped: this.#stopped }),
    };
    if (!this.#found) return last ? { version: last.version, is: 'failed', ...wrong } : null;
    const { version, got, download } = this.#found;
    const how = download ? ({ is: 'ready' } as const) : ({ is: 'coming', ...(got && { got }) } as const);
    return { version, ...how, ...wrong, ...this.#going };
  }

  get #going(): Pick<Update, 'isGoingOn' | 'isWaiting'> {
    return { ...(this.#isRestarting && { isGoingOn: true }), ...(this.#isWaiting && { isWaiting: true }) };
  }

  #change(now: Found): void {
    this.#found = now;
    const { window } = this.#asking;
    if (!window.isDestroyed()) window.webContents.send(UPDATE, this.said);
  }

  async #look(): Promise<string | undefined> {
    try {
      const found = await this.#its.checkForUpdates();
      if (this.#isRestarting) this.#isBehind = true;
      else if (found?.isUpdateAvailable === true) await this.#its.downloadUpdate();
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
    this.#stopped = undefined;
    this.#change(this.#found); // or a second failure would look like the first
    const stopped = await install(this.#asking, download.file, { version, unfinished }, this.#waits);
    if (this.#asking.window.isDestroyed()) return; // the installer goes on
    this.#isRestarting = false;
    this.#isWaiting = false;
    if (stopped !== null) this.#stopped = { version, why: whyOf(stopped) };
    this.#change(this.#found);
    if (!this.#isBehind) return;
    this.#isBehind = false;
    void this.look();
  }

  #waits = (now: boolean): void => {
    if (now === this.#isWaiting) return;
    this.#isWaiting = now;
    this.#change(this.#found);
  };

  /** The installer then ends by itself, and `restart` with it. The same button restarts after that, so this takes a moment. */
  async stopWaiting(): Promise<void> {
    if (!this.#found?.download || !this.#isWaiting) return;
    await giveUp(this.#found.download.file);
    await pause(TWICE);
    while (this.#isRestarting) await pause(PAUSE);
  }
}

export function keepUpdated(asking: Asking): void {
  const updates = asking.isInstalled ? new Updates(updater(), asking) : undefined;
  ipcMain.on(UPDATE, ({ sender, senderFrame }) => {
    const tell = async () => {
      if (updates && (await isPage(asking.home, senderFrame)) && !sender.isDestroyed())
        sender.send(UPDATE, updates.said);
    };
    void tell();
  });
  ipcMain.handle(LOOK, async ({ senderFrame }) =>
    (await isPage(asking.home, senderFrame)) ? updates?.look() : undefined,
  );
  ipcMain.handle(RESTART, async ({ senderFrame }, left: unknown) => {
    if (await isPage(asking.home, senderFrame)) await updates?.restart(shape.shape.unfinished.parse(left));
  });
  ipcMain.handle(STOP_WAITING, async ({ senderFrame }) => {
    if (await isPage(asking.home, senderFrame)) await updates?.stopWaiting();
  });
  let unfinished = asking.before?.unfinished ?? [];
  ipcMain.handle(UNFINISHED, async ({ senderFrame }) => {
    if (!(await isPage(asking.home, senderFrame))) return [];
    const now = unfinished;
    unfinished = [];
    return now;
  });
  if (updates) {
    const look = () => void updates.look();
    setTimeout(look, FIRST);
    setInterval(look, EACH);
  }
}
