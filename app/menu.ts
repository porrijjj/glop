import { BrowserWindow, Menu, type MenuItemConstructorOptions } from 'electron';

const separator: MenuItemConstructorOptions = { type: 'separator' };
/** Electron itself only zooms with + where that is typed with Shift. A browser also does without it, and with the number pad. */
const also = (role: 'zoomIn' | 'zoomOut' | 'resetZoom', key: string): MenuItemConstructorOptions => ({
  role,
  accelerator: `CommandOrControl+${key}`,
  visible: false,
  acceleratorWorksWhenHidden: true,
});

/** Moves through what was open in the window before. */
const move = (label: string, key: string, does: 'goBack' | 'goForward'): MenuItemConstructorOptions => ({
  label,
  accelerator: process.platform === 'darwin' ? `Command+${key === 'Left' ? '[' : ']'}` : `Alt+${key}`,
  click: () => BrowserWindow.getAllWindows()[0]?.webContents.navigationHistory[does](),
});

/**
 * What the keyboard does: back, copy, undo, zoom, reload, full screen and the like, with the keys of each system. Only macOS shows
 * it, since there every app has a menu.
 */
export function setMenu(): void {
  const mac: MenuItemConstructorOptions[] = process.platform === 'darwin' ? [{ role: 'appMenu' }] : [];
  const view: MenuItemConstructorOptions[] = [
    move('Back', 'Left', 'goBack'),
    move('Forward', 'Right', 'goForward'),
    separator,
    { role: 'reload' },
    { role: 'forceReload' },
    { role: 'toggleDevTools' },
    separator,
    { role: 'resetZoom' },
    { role: 'zoomIn' },
    { role: 'zoomOut' },
    also('zoomIn', '='),
    also('zoomIn', 'numadd'),
    also('zoomOut', 'numsub'),
    also('resetZoom', 'num0'),
    separator,
    { role: 'togglefullscreen' },
  ];
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([...mac, { role: 'editMenu' }, { role: 'viewMenu', submenu: view }, { role: 'windowMenu' }]),
  );
}
