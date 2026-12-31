import { useEffect } from 'react';
import type { RecordId } from '#calls/shapes/ids.ts';
import { usePlace } from '#page/data/address.ts';
import { orderOf, useSpot, type Found } from '#page/data/lines.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import { onAct, type Spot } from './go-to.ts';

interface Sought {
  spot: Spot | null;
  /** Whether Glopper is still asked where that is. */
  isComing: boolean;
}

/**
 * Where to go for what has this ID, once for each. After that the list stays where somebody put it, and so it does when they
 * have gone on before the answer is here.
 */
export function useOnce(place: string, id: string | undefined, { spot, isComing }: Sought) {
  const [shown, setShown] = useMemory(memory.shown, place);
  useEffect(() => {
    if (spot && id !== undefined) setShown(id);
  }, [spot, id, setShown]);
  useEffect(() => (isComing && id !== undefined ? onAct(() => setShown(id)) : undefined), [isComing, id, setShown]);
  return shown === id ? null : spot;
}

/**
 * Where another open record stands. When nobody has chosen one, that is the first of the list, and a change can make another
 * one the first. So the list goes to it only once for each order, or everything that is new would bring it back to the top.
 */
export function useNextSpot(place: string, found: Found, open: RecordId | undefined) {
  const { on } = usePlace();
  const [shown] = useMemory(memory.shown, place);
  const id = open === undefined || open === on ? open : orderOf(found.asked);
  return useOnce(place, id, useSpot(found, shown === id ? undefined : open));
}
