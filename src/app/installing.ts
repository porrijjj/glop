/** Runs the installer of an update, and closes Glopper once that needs it. */
import { existsSync } from 'node:fs';
import { mkdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import type { BrowserWindow } from 'electron';
import { spawn } from '#backend/calls/at-home.ts';
import { type Before, leaveBefore } from './before.ts';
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

/** Starts it, and gives how it has ended so far. */
function run(file: string) {
  const its = spawn(file, WORDS, { cwd: dirname(file), detached: true, stdio: 'ignore' });
  let ended: number | null | undefined;
  its.once('error', () => {
    ended = null; // Windows didn't start it
  });
  its.once('exit', (code) => {
    ended = code;
  });
  its.unref();
  return () => ended;
}

/**
 * Glopper stays open for as long as the installer can work beside it. When this ends, either Glopper is closed or nothing was
 * changed, and then it gives why. Somebody who keeps it open knows that.
 */
export async function install({ window, close }: Closing, file: string, before: Before) {
  const folder = dirname(file);
  const [ready, stays] = [join(folder, READY), join(folder, STAYS)];
  await Promise.all([ready, stays].map(take));
  const small = smallWindow(window, folder);
  // Also when somebody closes it before that. The installer goes on
  const closed = () => {
    small.show();
    leaveBefore(before);
  };
  window.once('closed', closed);
  const ended = run(file);
  while (ended() === undefined && !existsSync(ready)) await pause(PAUSE);
  const code = ended();
  if (code === undefined) {
    await take(ready);
    if (await close()) return null;
    await mkdir(stays);
    while (ended() === undefined) await pause(PAUSE);
  }
  window.off('closed', closed);
  small.drop();
  if (code === undefined) return null;
  return code === NO_ROOM ? 'room' : 'unknown';
}
