/** Shows glop in the window, and says why when that doesn't work. */
import { type BrowserWindow, dialog } from 'electron';
import { refusalIn } from '#backend/calls/refusal.ts';
import { addressFor } from '#ways/open.ts';

/** Chromium's code for an address where nobody answers. */
const NOBODY = -102;

/** Gives what opens the project in a folder, or glop without one. `starts` starts a glop when there is none. */
export function shownBy(window: BrowserWindow, home: string, starts: () => void) {
  const show = async (folder?: string): Promise<void> => {
    try {
      const address = await addressFor(home, folder, starts);
      // It sends the window on at once, which counts as a failure of the first address
      await window.loadURL(address).catch(() => {});
    } catch (error) {
      if (window.isDestroyed()) return;
      const why = refusalIn(error) ?? String(error);
      await dialog.showMessageBox(window, { type: 'error', message: why });
      if (folder !== undefined && window.webContents.getURL() === '') await show();
    }
  };
  // glop has ended since, and somebody loads the page again
  window.webContents.on('did-fail-load', (_, code, _why, _address, isWhole) => {
    if (isWhole && code === NOBODY) void show();
  });
  return show;
}
