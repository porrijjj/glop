/** Remembers where somebody is in the app, so that it opens there the next time. */
import type { BrowserWindow } from 'electron';
import { z } from 'zod';
import type { Keeper } from './keeping.ts';
import { ownFile, saveOwn } from './own-files.ts';

/** Somebody can go through a list with a key held down, so it is saved only this often. */
const OFTEN = 500;

const NAME = 'last-place.json';
const FORMAT = 1;
/** The address of the page after its port, so what a new version puts into that is here too. */
const place = z.object({ format: z.literal(FORMAT), address: z.string() });

interface LastPlace {
  /** None before the first time. */
  readonly now: () => Promise<string | undefined>;
  /** Saves it unless it is already, while the window goes on. */
  readonly save: () => Promise<void>;
}

export function rememberPlace({ webContents: page }: BrowserWindow, glopper: Keeper): LastPlace {
  let now: string | undefined;
  let kept: string | undefined;
  let waiting: NodeJS.Timeout | undefined;
  let saving = Promise.resolve();
  const keep = async () => {
    if (now === undefined || now === kept) return;
    const address = now;
    await saveOwn(NAME, { format: FORMAT, address });
    kept = address;
  };
  /** One after the other, so that the last one stays. */
  const save = () => {
    saving = saving.then(keep).catch(() => {}); // then it opens where it was before
    return saving;
  };
  const go = (address: string) => {
    const { pathname, search, hash } = new URL(address);
    if (!glopper.wasAt(address) || pathname !== '/') return;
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
  return { now: async () => now ?? (await ownFile(NAME, place))?.address, save };
}
