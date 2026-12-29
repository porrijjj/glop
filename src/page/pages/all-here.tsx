import { use, useCallback, useLayoutEffect, useState } from 'react';
import { useMoment } from '#page/pieces/skeleton.tsx';
import { Kept } from '#page/views/kept.tsx';
import { DetailsComing } from './no-answer.tsx';
import { HereContext } from './popup-size.ts';

/**
 * Whether each of these has been here once, so all of them are drawn together the first time. The popup hears of it. When that
 * takes longer than a moment, each is drawn as soon as it is here, unless somebody `comesFor` something in one of them. That one
 * comes at the place it was asked for, and nothing before it shows and then jumps there.
 */
export function useAllHere(ids: readonly string[], comesFor: boolean) {
  const [here, setHere] = useState<readonly string[]>([]);
  const [were, setWere] = useState(false);
  const areHere = were || ids.every((id) => here.includes(id));
  if (areHere && !were) setWere(true);
  const onHere = useCallback((id: string) => setHere((all) => (all.includes(id) ? all : [...all, id])), []);
  const tell = use(HereContext);
  useLayoutEffect(() => {
    if (areHere) tell?.();
  }, [areHere, tell]);
  const isSlow = useMoment(!areHere);
  return { areHere, isDrawn: areHere || (isSlow && !comesFor), onHere };
}

interface Props {
  areHere: boolean;
  isDrawn: boolean;
  place: string;
}

/** Goes back to where you were in `place` once all of them are here. */
export const UntilHere = ({ areHere, isDrawn, place }: Props) => (
  <>
    {areHere && <Kept place={place} />}
    {!isDrawn && <DetailsComing />}
  </>
);
