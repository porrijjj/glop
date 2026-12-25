/** What a list is asked for with, in the words of the cache. */
import type { Fold } from '#backend/cache/arrange.ts';
import type { Gathered } from '#backend/cache/gathered.ts';
import type { Shown } from '#backend/cache/lists.ts';
import { recordNamed } from '#backend/cache/named.ts';
import { viewsOf } from '#backend/cache/pages.ts';
import type { Now } from '#backend/cache/now.ts';
import type { Taken } from '#calls/call.ts';
import type { find } from '#calls/find.ts';
import { Meaning } from './meant.ts';

export type Asked = Omit<Taken<typeof find>, 'project'>;

const filtersIn = (filters: Asked['filters']) =>
  filters && new Map(Object.entries(filters).map(([property, choices]) => [property, choices.map(String)]));

/** What somebody asked for with the IDs of what they mean, and a sentence for each thing that means nothing here. */
export function meantBy(
  gathered: Gathered,
  { filters, group, sort }: Partial<Pick<Asked, 'filters' | 'group' | 'sort'>>,
) {
  const meaning = new Meaning(gathered);
  return { ...meaning.of({ filters: filtersIn(filters), group, sort }), ignored: meaning.ignored };
}

interface Found extends Shown {
  readonly gathered: Gathered;
  readonly ignored: readonly string[];
}

/** A tab, or a section of a record, which somebody can name like everywhere else. */
export function tabCalled({ all, db, items }: Now, tab: string | undefined): string | undefined {
  const cut = tab?.lastIndexOf('/') ?? -1;
  const [owner, id] = [tab?.slice(0, cut) ?? '', tab?.slice(cut + 1)];
  if (all.pages.some((page) => page.id === owner) || !all.sections.some((one) => one.tab.id === id)) return tab;
  return `${items.record(recordNamed(db, owner)).id}/${id}`;
}

/** The list that somebody asked for, with what it is made from. */
export function shownFor({ all, lists }: Now, asked: Asked): Found {
  const { tab, words, view, records, folds = [], down } = asked;
  const gathered = all.gathered({ tab, records });
  const { ignored, ...meant } = meantBy(gathered, asked);
  const chosen = { view: view ?? viewsOf(gathered.tab, gathered.collection).first, words, down, ...meant };
  const own: Fold[] = folds.map(({ key, open, all: every }) => ({ key, open, all: every }));
  return { ...lists.show({ tab, records }, chosen, own), gathered, ignored };
}
