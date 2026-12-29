/** Which view of a tab somebody has chosen, and what shows until its records are here. */
import type { Listed } from '#page/data/lines.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import type { Setup } from '#page/data/project.ts';
import { useViews } from '#page/data/views.ts';
import { useMoment } from '#page/pieces/skeleton.tsx';
import { isEmpty } from './empty.tsx';

interface Where {
  tab: Pick<Setup['pages'][number]['tabs'][number], 'views' | 'first'>;
  /** Where the page remembers the view. */
  keeps: string;
}

/**
 * `next` is the chosen one, and `view` the one that shows. What was there stays until the answer is here. When that takes
 * long, it is pale, or gives way to the shape of what is coming.
 */
export function useChosen({ found, asking, isOld }: Listed, { tab, keeps }: Where) {
  const [, setView] = useMemory(memory.view, keeps);
  const views = useViews(tab.views);
  const called = (name: string | undefined) => views.find(({ id }) => id === name);
  const here = called(found.asked.view) ?? called(tab.first);
  const next = called(asking.view) ?? here;
  const isSlow = useMoment(isOld);
  // What another view shows has the wrong shape for this one, and without records there is nothing to keep
  const isShape = isSlow && (next !== here || isEmpty(found));
  return { views, view: isSlow ? next : here, next, isShape, isPale: isSlow && !isShape, setView };
}
