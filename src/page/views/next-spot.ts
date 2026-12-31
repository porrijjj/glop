import { useEffect } from 'react';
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

/** Where the record is that somebody has chosen. While nobody has, each new filter, search or order starts at the top. */
export function useNextSpot(place: string, found: Found): Spot | 'top' | null {
  const { on } = usePlace();
  const [shown, setShown] = useMemory(memory.shown, place);
  const spot = useOnce(place, on, useSpot(found, shown === on ? undefined : on));
  useEffect(() => {
    if (on === undefined) setShown(); // so the same one can be chosen again
  }, [on, setShown]);

  const order = orderOf(found.asked);
  const [last, setLast] = useMemory(memory.sorted, place);
  useEffect(() => setLast(order), [order, setLast]);
  return on === undefined && last !== order ? 'top' : spot;
}
