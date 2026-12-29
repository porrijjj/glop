/** Where the open project leads in the list of all projects. */
import { useEffect } from 'react';
import { openIn, toAddress, usePlaceIn } from '#page/data/address.ts';
import { memory, useMemoryIn } from '#page/data/memory.ts';
import type { Setup } from '#page/data/project.ts';

/** To the tab the project opens at, at the address it had when you left it. Until it is read, to where you are. */
export function useHome(project: string, setup: Setup | undefined): string {
  const place = usePlaceIn(setup);
  const [left, setLeft] = useMemoryIn(project, memory.home);
  const home = setup && openIn(setup, {});
  const isHome = home !== undefined && place.page === home.page?.id && place.tab === home.tab?.id;
  const here = toAddress({ ...place, over: [] });
  useEffect(() => {
    if (isHome) setLeft(here);
  }, [isHome, here, setLeft]);
  if (!home || isHome) return here;
  return left ?? toAddress({ page: home.page?.id, tab: home.tab?.id });
}
