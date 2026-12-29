import { useEffect } from 'react';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useSpot, type Found } from '#page/data/lines.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import type { Spot } from './go-to.ts';

/** Where to go for what has this ID, once for each. After that the list stays where somebody put it. */
export function useOnce(place: string, id: string | undefined, spot: Spot | null) {
  const [shown, setShown] = useMemory(memory.shown, place);
  useEffect(() => {
    if (spot && id !== undefined) setShown(id);
  }, [spot, id, setShown]);
  return shown === id ? null : spot;
}

/** Where another open record stands. */
export function useNextSpot(place: string, found: Found, open: RecordId | undefined) {
  const [shown] = useMemory(memory.shown, place);
  const { spot } = useSpot(found, shown === open ? undefined : open);
  return useOnce(place, open, spot);
}
