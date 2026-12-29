/** Shows Glopper in the window, and says why when that doesn't work. */
import { type BrowserWindow, dialog } from 'electron';
import { addressFor, refusalIn } from '#ways/for-app.ts';
import type { Keeper } from './keeping.ts';
import { rememberPlace } from './last-place.ts';

/** Chromium's code for an address where nobody answers. */
const NOBODY = -102;

/**
 * `show` opens the project in a folder, or without it the place where somebody was last, and `keep` sees to it that this place
 * is saved. `glopper` starts one when there is none, and keeps it running.
 */
export function shownBy(window: BrowserWindow, home: string, glopper: Keeper) {
  const last = rememberPlace(window, glopper);
  const show = async (named?: string): Promise<void> => {
    try {
      const asks = named === undefined ? { at: await last.now() } : { folder: named };
      const address = await addressFor(home, asks, glopper.start);
      glopper.answers(address);
      void glopper.watch();
      // It sends the window on at once, which counts as a failure of the first address
      await window.loadURL(address).catch(() => {});
    } catch (error) {
      if (window.isDestroyed()) return;
      const why = refusalIn(error) ?? String(error);
      await dialog.showMessageBox(window, { type: 'error', message: why });
      if (window.webContents.getURL() !== '') return;
      if (named === undefined) window.close();
      else await show();
    }
  };
  // Glopper has ended since, and somebody loads the page again
  window.webContents.on('did-fail-load', (_, code, _why, _address, isWhole) => {
    if (isWhole && code === NOBODY) void show();
  });
  return { show, keep: last.save };
}
