import { useEffect } from 'react';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useSpot, type Found } from '#page/data/lines.ts';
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

/** Where another open record stands. */
export function useNextSpot(place: string, found: Found, open: RecordId | undefined) {
  const [shown] = useMemory(memory.shown, place);
  return useOnce(place, open, useSpot(found, shown === open ? undefined : open));
}
