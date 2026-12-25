/** Where the project's name leads. */
import { useEffect } from 'react';
import { toAddress, usePlace } from '#page/data/address.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import type { Setup } from '#page/data/project.ts';

type Pages = Setup['pages'];

const HOME = 'overview';

/** To Overview, or to the first page without one, at the address it had when you left it. */
export function useHome(pages: Pages, page: Pages[number] | undefined, tab: string | undefined) {
  const place = usePlace();
  const [left, setLeft] = useMemory(memory.home);
  const home = pages.find(({ id }) => id === HOME) ?? pages[0];
  const here = toAddress({ ...place, page: page?.id, tab, over: [] });
  useEffect(() => {
    if (page && page === home) setLeft(here);
  }, [page, home, here, setLeft]);
  return page === home ? here : (left ?? toAddress({ page: home?.id }));
}
