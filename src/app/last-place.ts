/** Remembers where somebody is in the app, so that it opens there the next time. */
import type { BrowserWindow } from 'electron';
import { isProject, keepPlace, knownOn, lastPlaceOn } from '#backend/calls/at-home.ts';
import { isOurs } from './ours.ts';

/** Somebody can go through a list with a key held down, so it is saved only this often. */
const OFTEN = 500;

/** A project, and the place in it as the address says that. */
interface Place {
  readonly folder?: string | undefined;
  readonly at?: string | undefined;
}

/** In a project that is gone nobody can go on, so then it is only the one before. */
function placeOf(home: string, address = '/'): Place {
  const { search, hash } = new URL(address, 'http://localhost');
  const id = new URLSearchParams(search).get('project');
  const all = knownOn(home).saved.filter(({ folder }) => isProject(folder));
  const last = all.find((one) => one.id === id);
  return last ? { folder: last.folder, at: hash } : { folder: all[0]?.folder };
}

interface LastPlace {
  readonly now: () => Place;
  /** Saves it unless it is already, while the window goes on. */
  readonly save: () => Promise<void>;
}

export function rememberPlace({ webContents: page }: BrowserWindow, home: string): LastPlace {
  let now: string | undefined;
  let kept: string | undefined;
  let waiting: NodeJS.Timeout | undefined;
  let saving = Promise.resolve();
  const keep = async () => {
    if (now === undefined || now === kept) return;
    const address = now;
    await keepPlace(home, address);
    kept = address;
  };
  /** One after the other, so that the last one stays. */
  const save = () => {
    saving = saving.then(keep).catch(() => {}); // then it opens where it was before
    return saving;
  };
  const go = (address: string) => {
    const { pathname, search, hash } = new URL(address);
    if (!isOurs(home, address) || pathname !== '/') return;
    now = search + hash;
    waiting ??= setTimeout(() => {
      waiting = undefined;
      void save();
    }, OFTEN);
  };
  page.on('did-navigate', (_, address) => {
    go(address);
  });
  page.on('did-navigate-in-page', (_, address, isWhole) => {
    if (isWhole) go(address);
  });
  return { now: () => placeOf(home, now ?? lastPlaceOn(home)), save };
}
