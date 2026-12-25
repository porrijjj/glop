/** What a list is asked for with, in the words of the cache. */
import type { Fold } from '#backend/cache/arrange.ts';
import type { Gathered } from '#backend/cache/gathered.ts';
import type { Shown } from '#backend/cache/lists.ts';
import { viewsOf } from '#backend/cache/pages.ts';
import type { Now } from '#backend/cache/project.ts';
import type { Taken } from '#calls/call.ts';
import type { find } from '#calls/find.ts';

export type Asked = Omit<Taken<typeof find>, 'project'>;

const filtersIn = (filters: Asked['filters']) =>
  filters && new Map(Object.entries(filters).map(([property, choices]) => [property, choices.map(String)]));

export const askedIn = ({ tab, words, filters }: Pick<Asked, 'tab' | 'words' | 'filters'>) => ({
  tab,
  words,
  filters: filtersIn(filters),
});

/** The list that somebody asked for, with what it is made from. */
export function shownFor({ all, lists }: Now, asked: Asked): Shown & { readonly gathered: Gathered } {
  const { view, records, folds = [], group, sort, down } = asked;
  const { tab, words, filters } = askedIn(asked);
  const gathered = all.gathered({ tab, records });
  const chosen = { view: view ?? viewsOf(gathered.tab, gathered.collection).first, words, filters, group, sort, down };
  const own: Fold[] = folds.map(({ key, open, all: every }) => ({ key, open, all: every }));
  return { ...lists.show({ tab, records }, chosen, own), gathered };
}
