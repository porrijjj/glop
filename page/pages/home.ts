/** Where the open project leads in the list of all projects. */
import { useEffect } from 'react';
import { openIn, toAddress, usePlace } from '#page/data/address.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import type { Setup } from '#page/data/project.ts';

/** To the tab the project opens at, at the address it had when you left it. */
export function useHome(setup: Setup, { page, tab }: ReturnType<typeof openIn>): string {
  const place = usePlace();
  const [left, setLeft] = useMemory(memory.home);
  const home = openIn(setup, {});
  const isHome = page === home.page && tab === home.tab;
  const here = toAddress({ ...place, over: [] });
  useEffect(() => {
    if (isHome) setLeft(here);
  }, [isHome, here, setLeft]);
  return isHome ? here : (left ?? toAddress({ page: home.page?.id, tab: home.tab?.id }));
}
