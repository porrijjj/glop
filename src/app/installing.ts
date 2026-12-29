/** Runs the installer of an update, and closes Glopper once that needs it. */
import { mkdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import type { BrowserWindow } from 'electron';
import { spawn } from '#ways/for-app.ts';
import { type Before, leaveBefore } from './before.ts';
import { isThere } from './own-files.ts';
import { smallWindow } from './small-window.ts';

export interface Closing {
  readonly window: BrowserWindow;
  /** Closes the window once everything in it is kept. Gives whether it did. */
  readonly close: () => Promise<boolean>;
}

/** The installer makes this folder once it has unpacked and checked everything, and waits until Glopper is closed. A file could still be open. */
const READY = 'ready';
/** What it finds in its place when somebody keeps Glopper open. It then ends without a change. */
const STAYS = 'stays';
/** How it ends when a disk has too little room. */
const NO_ROOM = 3;

/** An update that opens Glopper again and has no window. */
const WORDS = ['--updated', '/S', '--force-run'];
const PAUSE = 100;

const take = (folder: string) => rm(folder, { recursive: true, force: true });

/** Starts it. `ended` gives how it has ended so far. */
function run(file: string) {
  const its = spawn(file, WORDS, { cwd: dirname(file), detached: true, stdio: 'ignore' });
  let code: number | null | undefined;
  its.once('error', () => {
    code = null; // Windows didn't start it
  });
  its.once('exit', (now) => {
    code = now;
  });
  its.unref();
  return { process: its, ended: () => code };
}

/**
 * Glopper stays open for as long as the installer can work beside it. When this ends, either Glopper is closed or nothing was
 * changed, and then it gives why. Somebody who keeps it open knows that. Whatever goes wrong here gives why too, such as when
 * a virus scanner lets nobody start the installer, which Windows can also say by throwing.
 */
export async function install({ window, close }: Closing, file: string, before: Before) {
  const folder = dirname(file);
  const [ready, stays] = [join(folder, READY), join(folder, STAYS)];
  let small: Awaited<ReturnType<typeof smallWindow>> | undefined;
  let installer: ReturnType<typeof run> | undefined;
  // Also when somebody closes it before the installer is ready, which then goes on
  const closed = () => {
    if (!installer) return;
    small?.show(installer.process.pid);
    leaveBefore(before);
  };
  window.once('closed', closed);
  try {
    await Promise.all([ready, stays].map(take));
    small = await smallWindow(window, folder);
    if (window.isDestroyed()) return null; // somebody closed it, so nothing has begun yet
    installer = run(file);
    const { ended } = installer;
    while (ended() === undefined && !(await isThere(ready)) && !window.isDestroyed()) await pause(PAUSE);
    if (window.isDestroyed()) return null;
    const code = ended();
    if (code !== undefined) return code === NO_ROOM ? 'room' : 'unknown';
    await take(ready);
    if (await close()) return null;
    await mkdir(stays);
    while (ended() === undefined) await pause(PAUSE);
    return null;
  } catch {
    if (window.isDestroyed()) return null;
    installer?.process.kill(); // it would wait until Glopper is closed, and has changed nothing yet
    return 'unknown';
  } finally {
    window.off('closed', closed);
    small?.drop();
  }
}
