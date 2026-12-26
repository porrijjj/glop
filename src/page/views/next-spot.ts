import { useEffect } from 'react';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useSpot, type Found } from '#page/data/lines.ts';
import { memory, useMemory } from '#page/data/memory.ts';

/** Where another open record stands, so the list goes there once. Otherwise it stays where somebody put it. */
export function useNextSpot(place: string, found: Found, open: RecordId | undefined) {
  const [shown, setShown] = useMemory(memory.shown, place);
  const spot = useSpot(found, shown === open ? undefined : open);
  useEffect(() => {
    if (spot && open !== undefined) setShown(open);
  }, [spot, open, setShown]);
  return spot;
}
