/**
 * Loads a file again after that was cut off. A type of file only says that it failed: whether the file couldn't be reached
 * or can't be read is found out here, once for all of them.
 */
import { createContext, use, useEffect, useEffectEvent, useState } from 'react';
import type { Cover } from '#calls/shapes/files.ts';
import { didNotLoad } from './elsewhere.ts';

/** Waits until files can be reached, those of Glopper or those on other websites. Gives whether they couldn't be. */
export type Reach = (from: 'glopper' | 'elsewhere') => Promise<boolean>;
export const ReachContext = createContext<Reach>(() => Promise.resolve(false));

interface Tried {
  url: string | undefined;
  /** How often it was loaded again. Whatever loads it is made anew for each. */
  again: number;
  /** How often in a row it failed although it could be reached. */
  failed: number;
  now: 'loads' | 'asks' | 'damaged';
}

export interface Again extends Pick<Tried, 'again'> {
  isDamaged: boolean;
  /** It didn't load. */
  fail: () => void;
}

/** Glopper can be back before anybody asks, so only what fails twice in a row does fail. */
const MOST = 2;

/** Does something with what Glopper has. It waits while Glopper is away, and tries again when that was cut off. */
export async function tryAgain<Of>(does: () => Promise<Of>, reach: Reach): Promise<Of> {
  for (let failed = 0; ;)
    try {
      return await does();
    } catch (error) {
      failed = (await reach('glopper')) ? 0 : failed + 1;
      if (failed >= MOST) throw error;
    }
}

export function useAgain({ url, link }: Pick<Cover, 'url' | 'link'>): Again {
  const reach = use(ReachContext);
  const [last, set] = useState<Tried>({ url, again: 0, failed: 0, now: 'loads' });
  const tried: Tried = last.url === url ? last : { ...last, url, failed: 0, now: 'loads' };
  const { again, failed, now } = tried;
  const isAsking = now === 'asks';
  const from = link === undefined ? 'glopper' : 'elsewhere';
  const decide = useEffectEvent((wasAway: boolean) => {
    if (!wasAway && failed >= MOST) {
      set({ ...tried, now: 'damaged' });
      didNotLoad({ url, link });
    } else set({ ...tried, again: again + 1, failed: wasAway ? 0 : failed, now: 'loads' });
  });
  useEffect(() => {
    let left = !isAsking;
    if (isAsking) void reach(from).then((wasAway) => left || decide(wasAway));
    return () => {
      left = true;
    };
  }, [isAsking, reach, from]);
  return {
    again,
    // Without a connection nobody knows when another website is back, so it says that meanwhile
    isDamaged: now === 'damaged' || (isAsking && link !== undefined && !navigator.onLine),
    fail: () => {
      if (now === 'loads') set({ ...tried, failed: failed + 1, now: 'asks' });
    },
  };
}

/** Tells it once a file has failed. */
export function useFailed(hasFailed: boolean, tell: () => void) {
  const told = useEffectEvent(tell);
  useEffect(() => {
    if (hasFailed) told();
  }, [hasFailed]);
}
