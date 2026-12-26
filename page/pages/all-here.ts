import { use, useCallback, useLayoutEffect, useState } from 'react';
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
