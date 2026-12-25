/** Which page and tab are open, and where the project's name leads. */
import { useEffect } from 'react';
import { toAddress, usePlace, type Place } from '#page/data/address.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import type { Setup } from '#page/data/project.ts';

type Known = Pick<Setup, 'pages' | 'opens'>;

/** What an address without a page means is said by the project. */
export function openIn({ pages, opens }: Known, place: Place) {
  const named = pages.find(({ id }) => id === place.page);
  const page = named ?? pages.find(({ id }) => id === opens.page);
  const wanted = named ? place.tab : opens.tab;
  return { page, tab: page?.tabs.find(({ id }) => id === wanted) ?? page?.tabs[0] };
}

/** To the tab the project opens at, at the address it had when you left it. */
export function useHome(setup: Known, { page, tab }: ReturnType<typeof openIn>): string {
  const place = usePlace();
  const [left, setLeft] = useMemory(memory.home);
  const home = openIn(setup, {});
  const isHome = page === home.page && tab === home.tab;
  const here = toAddress({ ...place, page: page?.id, tab: tab?.id, over: [] });
  useEffect(() => {
    if (isHome) setLeft(here);
  }, [isHome, here, setLeft]);
  return isHome ? here : (left ?? toAddress({ page: home.page?.id, tab: home.tab?.id }));
}
