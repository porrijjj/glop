import { Menu } from 'electron';

/**
 * What the keyboard does: copy, undo, zoom, reload, full screen and the like, with the keys of each system. Only macOS shows
 * it, since there every app has a menu.
 */
export function setMenu(): void {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      ...(process.platform === 'darwin' ? [{ role: 'appMenu' } as const] : []),
      { role: 'editMenu' },
      { role: 'viewMenu' },
      { role: 'windowMenu' },
    ]),
  );
}
