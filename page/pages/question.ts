/** A tab with all it needs: what was chosen in it, as far as it still fits, and otherwise what it starts with. */
import { usePlace } from '#page/data/address.ts';
import { useOffers } from '#page/data/choices.ts';
import { useList } from '#page/data/lines.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import type { Setup } from '#page/data/project.ts';

type Tab = Setup['sections'][number];

interface Where {
  /** What glop calls it: `PAGE/TAB`, or `RECORD/SECTION`. */
  asks: string;
  /** Where the page remembers what somebody looks for and where they are. */
  place: string;
  /** Where it remembers the view, the grouping and the order, which a section has in common wherever it is. */
  keeps: string;
}

/** The view of a tab. A record beside its list is only in the list. */
function viewOf({ views, first }: Tab, chosen: string | undefined, beside: boolean) {
  if (beside && views.includes('list')) return 'list';
  return chosen !== undefined && views.includes(chosen) ? chosen : first;
}

function useQuestion({ asks, place, keeps }: Where, tab: Tab) {
  const { on } = usePlace();
  const [chosen] = useMemory(memory.view, keeps);
  const [words] = useMemory(memory.search, place);
  const [filters] = useMemory(memory.filters, place);
  const [folds] = useMemory(memory.folds, place);
  const [group] = useMemory(memory.group, keeps);
  const [order] = useMemory(memory.order, keeps);
  const view = viewOf(tab, chosen, on !== undefined);
  // A column doesn't fold, so what is folded in the other views is all there on a board
  const folded = view === 'board' ? undefined : folds;
  return { tab: asks, view, words, filters, folds: folded, group, sort: order?.by, down: order?.down };
}

export function useTab(where: Where, tab: Tab) {
  const question = useQuestion(where, tab);
  const list = useList(question, where.place);
  const offers = useOffers(where.asks, question.filters);
  return { list, offers };
}
