/** What a tab asks for: what was chosen in it, as far as it still fits, and otherwise what it starts with. */
import { usePlace } from '#page/data/address.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import type { Setup } from '#page/data/project.ts';

type Tab = Setup['pages'][number]['tabs'][number];

/** The view of a tab. A record beside its list is only in the list. */
function viewOf({ views, first }: Tab, chosen: string | undefined, beside: boolean) {
  if (beside && views.includes('list')) return 'list';
  return chosen !== undefined && views.includes(chosen) ? chosen : first;
}

export function useQuestion(place: string, tab: Tab) {
  const { on } = usePlace();
  const [chosen] = useMemory(memory.view, place);
  const [words] = useMemory(memory.search, place);
  const [filters] = useMemory(memory.filters, place);
  const [folds] = useMemory(memory.folds, place);
  const [group] = useMemory(memory.group, place);
  const [order] = useMemory(memory.order, place);
  const view = viewOf(tab, chosen, on !== undefined);
  // A column doesn't fold, so what is folded in the other views is all there on a board
  const folded = view === 'board' ? undefined : folds;
  return { tab: place, view, words, filters, folds: folded, group, sort: order?.by, down: order?.down };
}
