/**
 * The buttons of the system at the end of the page's own header, since the window has no title bar. The page leaves room for
 * them and says where the window can be moved.
 */
import { ipcMain, nativeTheme, type BrowserWindow } from 'electron';
import { ZOOMED } from './bridge.ts';
import { INK } from './colors.ts';

/** How high the header is before anybody zooms. */
const HEADER = 55;
/** Lower than this, the system makes them higher than they are said to be, and they would lie over what is under the header. */
const LEAST = 32;
/** Whatever the page shows there is seen through them, also while a popup dims it. */
const CLEAR = '#00000000';

const barAt = (zoom: number) => ({
  color: CLEAR,
  symbolColor: INK(),
  height: Math.max(LEAST, Math.round(HEADER * zoom)),
});
export const BAR = { titleBarStyle: 'hidden', titleBarOverlay: barAt(1) } as const;

/** Keeps them as high as the header and in the colors of the system. */
export function keepBar(window: BrowserWindow): void {
  if (process.platform === 'darwin') return; // where they always look the same
  const { webContents: page } = window;
  const fit = () => {
    window.setTitleBarOverlay(barAt(page.getZoomFactor()));
  };
  ipcMain.on(ZOOMED, fit);
  page.on('dom-ready', fit); // it remembers its zoom
  nativeTheme.on('updated', fit);
}
