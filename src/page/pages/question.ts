/** A tab with all it needs: what was chosen in it, as far as it still fits, and otherwise what it starts with. */
import { usePlace } from '#page/data/address.ts';
import { useKept } from '#page/data/replying.ts';
import { useOffers } from '#page/data/choices.ts';
import { useList } from '#page/data/lines.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import type { Setup } from '#page/data/project.ts';
import { useViews, type View } from '#page/data/views.ts';
import { ticked } from '#page/views/filters.ts';

type Tab = Setup['pages'][number]['tabs'][number];

interface Where {
  /** What Glopper calls it: `PAGE/TAB`, or `RECORD/SECTION`. */
  asks: string;
  /** Where the page remembers what somebody looks for and where they are. */
  place: string;
  /** Where it remembers the view, the grouping and the order, which a section has in common wherever it is. */
  keeps: string;
}

const named = (views: readonly View[], id: string | undefined) => views.find((one) => one.id === id);

/** The view of a tab. While a record is open in it, that is one that shows it beside itself, if the tab has any. */
function viewOf(views: readonly View[], { first }: Tab, chosen: string | undefined, isOpen: boolean) {
  const all = isOpen ? views.filter(({ opens }) => opens === 'beside') : [];
  return named(all, chosen) ?? all[0] ?? named(views, chosen) ?? named(views, first);
}

function useQuestion({ asks, place, keeps }: Where, tab: Tab) {
  const { on } = usePlace();
  const [chosen] = useMemory(memory.view, keeps);
  const [words] = useMemory(memory.search, place);
  const [picks] = useMemory(memory.filters, place);
  const keep = useKept(place);
  const [folds] = useMemory(memory.folds, place);
  const [group] = useMemory(memory.group, keeps);
  const [order] = useMemory(memory.order, keeps);
  const view = viewOf(useViews(tab.views), tab, chosen, on !== undefined);
  // A column doesn't fold, so what is folded in the other views is all there on a board
  const folded = view?.lines === 'columns' ? undefined : folds;
  return {
    tab: asks,
    view: view?.id,
    words,
    filters: picks?.filters,
    not: picks && ticked(picks.not),
    keep,
    folds: folded,
    group,
    sort: order?.by,
    down: order?.down,
  };
}

export function useTab(where: Where, tab: Tab) {
  const question = useQuestion(where, tab);
  const list = useList(question, where.place);
  const offers = useOffers(where.asks, question);
  return { list, offers, view: question.view };
}
