import { use, useEffect } from 'react';
import { usePlace } from '#page/data/address.ts';
import { orderOf } from '#page/data/list-left.ts';
import { useSpot, type Listed } from '#page/data/lines.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import { InSectionContext } from '#page/pieces/room.tsx';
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
  const isNew = id !== undefined && shown !== id;
  useEffect(() => {
    if (isNew && spot && !isComing) setShown(id);
  }, [isNew, id, spot, isComing, setShown]);
  useEffect(() => (isNew && isComing ? onAct(() => setShown(id)) : undefined), [isNew, id, isComing, setShown]);
  return isNew ? spot : null;
}

/**
 * Where the record is that somebody has chosen, once for each new choice, filter, search or order. In an open record nobody
 * chooses one, and it would scroll the page around the list.
 */
export function useNextSpot(place: string, { found, asking, isComing: isListComing }: Listed): Spot | null {
  const { on: open } = usePlace();
  const on = use(InSectionContext) ? undefined : open;
  const [shown, setShown] = useMemory(memory.shown, place);
  const id = on === undefined ? undefined : `${on} ${orderOf(found.asked)}`;
  const { spot, isComing: isSpotComing } = useSpot(found, shown === id ? undefined : on);
  // Asked at the same time as the list, or its top would show first
  useSpot({ asked: asking }, orderOf(asking) === orderOf(found.asked) ? undefined : on);
  const isComing = isListComing || isSpotComing;
  const isMissing = !spot && !isComing;
  useEffect(() => {
    if (id === undefined) setShown(); // so the same one can be chosen again
    else if (isMissing) setShown(id); // nothing moves when it comes into the list later
  }, [id, isMissing, setShown]);
  return useOnce(place, id, { spot, isComing });
}
