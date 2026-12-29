/** The small window that says that Glopper is updating. It takes the place of this one while that is closed. */
import { copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { app, type BrowserWindow, screen } from 'electron';
import { APP } from '#scripts/made.ts';
import { spawn } from '#ways/for-app.ts';
import { smallWindowColors } from './colors.ts';

const NAME = 'updating.exe';

interface Small {
  /** It stays for as long as this process goes on, and then until Glopper opens. */
  readonly show: (installer: number | undefined) => void;
  /** For when this one stays open. */
  readonly drop: () => void;
}
const quiet = () => {};
const NONE: Small = { show: quiet, drop: quiet };

/**
 * Starts it on the same screen, where nobody sees it yet. `folder` is where a copy of it can lie, since no file of the app
 * may be in use then. An update also works without it, such as on a full disk or when Windows refuses to start it.
 */
export async function smallWindow(window: BrowserWindow, folder: string): Promise<Small> {
  if (!window.isVisible()) return NONE; // as in a test
  const { workArea, scaleFactor } = screen.getDisplayMatching(window.getBounds());
  const { x, y, width, height } = screen.dipToScreenRect(null, workArea);
  const middle = [x + width / 2, y + height / 2].map(Math.round);
  const program = join(folder, NAME);
  const words = [app.getPath('exe'), APP, ...smallWindowColors(), ...middle, scaleFactor].map(String);
  try {
    await copyFile(join(process.resourcesPath, NAME), program);
    const its = spawn(program, words, { cwd: folder, detached: true, stdio: ['pipe', 'ignore', 'ignore'] });
    its.on('error', quiet);
    its.stdin.on('error', quiet);
    its.unref();
    return { show: (installer) => its.stdin.end(`${installer ?? ''}\n`), drop: () => its.stdin.end() };
  } catch {
    return NONE;
  }
}
