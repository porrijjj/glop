import { use, useCallback, useLayoutEffect, useState } from 'react';
import { Kept } from '#page/views/kept.tsx';
import { DetailsComing } from './no-answer.tsx';
import { HereContext } from './popup-size.ts';

/** Whether each of these has been here once, so all of them are drawn together the first time. The popup hears of it. */
export function useAllHere(ids: readonly string[]) {
  const [here, setHere] = useState<readonly string[]>([]);
  const [were, setWere] = useState(false);
  const areHere = were || ids.every((id) => here.includes(id));
  if (areHere && !were) setWere(true);
  const onHere = useCallback((id: string) => setHere((all) => (all.includes(id) ? all : [...all, id])), []);
  const tell = use(HereContext);
  useLayoutEffect(() => {
    if (areHere) tell?.();
  }, [areHere, tell]);
  return { areHere, onHere };
}

/** Goes back to where you were in `place` once all of them are here. */
export const UntilHere = ({ areHere, place }: { areHere: boolean; place: string }) =>
  areHere ? <Kept place={place} /> : <DetailsComing />;
