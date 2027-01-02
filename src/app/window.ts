/** The one window, and what the page in it may do. */
import { join } from 'node:path';
import { app, BrowserWindow, nativeTheme, shell } from 'electron';
import { APP, commit } from '#scripts/made.ts';
import { PAGE } from './colors.ts';
import { setMenu } from './menu.ts';
import { letMove } from './moves.ts';
import type { Keeper } from './keeping.ts';
import { isOurs } from './ours.ts';
import { keepTheme } from './theme.ts';
import { BAR, keepBar } from './title-bar.ts';

/** Opens a website in the browser somebody uses. */
async function openOutside(home: string, address: string): Promise<void> {
  const { protocol } = new URL(address);
  // Any other could start a program
  if (protocol !== 'https:' && protocol !== 'http:') return;
  if (!(await isOurs(home, address))) await shell.openExternal(address);
}

/** A page that crashes again within this long would only go on doing so. */
const SOON = 10_000;

/** Loads the page again when its process has crashed, or the window would stay empty. */
function keepUp({ webContents: page }: BrowserWindow): void {
  let last = -SOON;
  page.on('render-process-gone', () => {
    const now = performance.now();
    if (now - last > SOON) page.reload();
    last = now;
  });
}

/**
 * The page only ever asks to fill the screen, and to copy after a click. Without one it would be asked for reading what somebody
 * copied elsewhere, which it never may. What runs in a frame, such as a game, can only hold the pointer, until somebody presses
 * Escape.
 */
const isAllowed = (permission: string, isMainFrame: boolean) =>
  permission === (isMainFrame ? 'fullscreen' : 'pointerLock');

function letAsk(home: string, { webContents: page }: BrowserWindow): void {
  page.session.setPermissionRequestHandler((_, permission, answer, { requestingUrl, isMainFrame }) => {
    if (permission === 'clipboard-sanitized-write' && isMainFrame) void isOurs(home, requestingUrl).then(answer);
    else answer(isAllowed(permission, isMainFrame));
  });
  page.session.setPermissionCheckHandler((_, permission, __, { isMainFrame }) => isAllowed(permission, isMainFrame));
}

/** Everything has the theme of the system until `nativeTheme` has another one, so that comes before this. */
export function makeWindow(home: string, glopper: Keeper): BrowserWindow {
  setMenu();
  void keepTheme(home);
  // By this Windows knows that it belongs to the shortcuts of the installer
  if (commit !== undefined) app.setAppUserModelId(APP);
  const window = new BrowserWindow({
    name: 'glopper', // by which its size and place are remembered
    windowStatePersistence: true,
    title: 'Glopper',
    width: 1280,
    height: 800,
    show: false,
    backgroundColor: PAGE(), // before there is a page, so that nothing flashes
    ...BAR,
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
    window.setBackgroundColor(PAGE());
  });
  keepBar(window);
  keepUp(window);
  letMove(window);

  const { webContents: page } = window;
  page.setWindowOpenHandler(({ url }) => {
    void openOutside(home, url);
    return { action: 'deny' };
  });
  page.on('will-navigate', (event) => {
    if (glopper.isAt(event.url) && new URL(event.url).pathname === '/') return;
    event.preventDefault();
    void openOutside(home, event.url);
  });
  letAsk(home, window);
  return window;
}
