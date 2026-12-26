/** The one window, and what the page in it may do. */
import { join } from 'node:path';
import { BrowserWindow, nativeTheme, shell } from 'electron';
import { servingOn } from '#backend/calls/at-home.ts';
import css from '#page/style.css?raw';
import { tell } from '#ways/tell.ts';
import { setMenu } from './menu.ts';
import { isOurs } from './ours.ts';

const [, light = '', dark = ''] = /--color-page: light-dark\((.+?), (.+?)\)/u.exec(css) ?? [];
/** Before there is a page, so that nothing flashes. */
const color = () => (nativeTheme.shouldUseDarkColors ? dark : light);

/** Opens an address in the browser somebody uses. That one isn't let in to a file of glop yet, so it gets a key for it. */
async function openOutside(home: string, address: string): Promise<void> {
  const { protocol, pathname, search } = new URL(address);
  if (!isOurs(home, address)) {
    // Any other could start a program
    if (protocol === 'https:' || protocol === 'http:') await shell.openExternal(address);
  } else if (pathname.startsWith('/files/')) {
    const told = await tell(servingOn(home), 'open', { at: pathname + search });
    if (told?.address !== undefined) await shell.openExternal(told.address);
  }
}

export function makeWindow(home: string): BrowserWindow {
  setMenu();
  const window = new BrowserWindow({
    name: 'glop', // by which its size and place are remembered
    windowStatePersistence: true,
    title: 'glop',
    width: 1280,
    height: 800,
    show: false,
    backgroundColor: color(),
    webPreferences: {
      preload: join(import.meta.dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false, // it would get its words from a website
    },
  });
  window.setMenuBarVisibility(false);
  nativeTheme.on('updated', () => {
    window.setBackgroundColor(color());
  });

  const { webContents: page } = window;
  page.setWindowOpenHandler(({ url }) => {
    void openOutside(home, url);
    return { action: 'deny' };
  });
  page.on('will-navigate', (event) => {
    if (isOurs(home, event.url) && new URL(event.url).pathname === '/') return;
    event.preventDefault();
    void openOutside(home, event.url);
  });
  // The page only ever asks to fill the screen
  page.session.setPermissionRequestHandler((_, permission, answer) => {
    answer(permission === 'fullscreen');
  });
  page.session.setPermissionCheckHandler((_, permission) => permission === 'fullscreen');
  return window;
}
