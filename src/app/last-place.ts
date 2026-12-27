/** Remembers where somebody is in the app, so that it opens there the next time. */
import { app, type BrowserWindow } from 'electron';
import { isProject, keepPlace, knownOn, lastPlaceOn } from '#backend/calls/at-home.ts';
import { isOurs } from './ours.ts';

/** Somebody can go through a list with a key held down, so it is saved only this often. */
const OFTEN = 500;

/** A project, and the place in it as the address says that. */
export interface Place {
  readonly folder?: string | undefined;
  readonly at?: string | undefined;
}

/** In a project that is gone nobody can go on, so then it is only the one before. */
function placeOn(home: string): Place {
  const { search, hash } = new URL(lastPlaceOn(home) ?? '/', 'http://localhost');
  const id = new URLSearchParams(search).get('project');
  const all = knownOn(home).saved.filter(({ folder }) => isProject(folder));
  const last = all.find((one) => one.id === id);
  return last ? { folder: last.folder, at: hash } : { folder: all[0]?.folder };
}

/** Gives what says where that was. */
export function rememberPlace({ webContents: page }: BrowserWindow, home: string): () => Place {
  let next: string | undefined;
  let waiting: NodeJS.Timeout | undefined;
  const save = () => {
    clearTimeout(waiting);
    waiting = undefined;
    if (next === undefined) return;
    try {
      keepPlace(home, next);
      next = undefined;
    } catch {
      // Then it opens where it was before
    }
  };
  const go = (address: string) => {
    const { pathname, search, hash } = new URL(address);
    if (!isOurs(home, address) || pathname !== '/') return;
    next = search + hash;
    waiting ??= setTimeout(save, OFTEN);
  };
  page.on('did-navigate', (_, address) => {
    go(address);
  });
  page.on('did-navigate-in-page', (_, address, isWhole) => {
    if (isWhole) go(address);
  });
  app.on('will-quit', save);
  return () => {
    save();
    return placeOn(home);
  };
}
