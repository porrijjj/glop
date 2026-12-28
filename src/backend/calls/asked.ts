/** What a list is asked for with, in the words of the cache. */
import type { Fold } from '#backend/cache/arrange.ts';
import type { Gathered } from '#backend/cache/gathered.ts';
import type { Shown } from '#backend/cache/lists.ts';
import { recordNamed } from '#backend/cache/named.ts';
import { cutPlace } from '#backend/cache/sections.ts';
import { recordViews, viewsOf } from '#backend/cache/views.ts';
import type { Taken } from '#calls/call.ts';
import type { find } from '#calls/find.ts';
import type { Asking } from './does.ts';
import { calledIn, instead, Meaning } from './meant.ts';

export type Asked = Omit<Taken<typeof find>, 'project'>;

const filtersIn = (filters: Asked['filters']) =>
  filters && new Map(Object.entries(filters).map(([property, choices]) => [property, choices.map(String)]));

/** What somebody asked for with the IDs of what they mean, and a sentence for each thing that means nothing here. */
export function meantBy(
  gathered: Gathered,
  { filters, not, group, sort }: Partial<Pick<Asked, 'filters' | 'not' | 'group' | 'sort'>>,
  me: Asking['me'],
) {
  const meaning = new Meaning(gathered, me);
  return { ...meaning.of({ filters: filtersIn(filters), not: filtersIn(not), group, sort }), ignored: meaning.ignored };
}

interface Found extends Shown {
  readonly gathered: Gathered;
  readonly ignored: readonly string[];
  /** The record it belongs to, or the page it is in. */
  readonly owner: string;
}

/** A tab, or a section of a record, which somebody can name like everywhere else. */
export function tabCalled({ all, db, items }: Asking, tab: string | undefined): string | undefined {
  const [owner, id] = cutPlace(tab ?? '', all.sections);
  const isOfRecord = owner !== '' && all.sections.some((one) => one.tab.id === id);
  if (!isOfRecord || all.pages.some((page) => page.id === owner)) return tab;
  return `${items.record(recordNamed(db, owner)).id}/${id}`;
}

/** The list that somebody asked for, with what it is made from. */
export function shownFor({ all, lists, setup, me }: Asking, asked: Asked): Found {
  const { tab, words, view, records, folds = [], down, keep } = asked;
  const gathered = all.gathered({ tab, records, me: me.id });
  const { ignored, ...meant } = meantBy(gathered, asked, me);
  const views = recordViews(setup);
  const named = view === undefined ? undefined : calledIn(views, view);
  if (view !== undefined && !named) ignored.push(`Unknown view ${view}${instead(views)}`);
  const { lines, nests, widest } = named ?? viewsOf(gathered.tab, gathered.collection, setup).first;
  const chosen = { view: { lines, nests, widest }, words, down, keep, ...meant };
  const folded: Fold[] = folds.map(({ key, open, all: every }) => ({ key, open, all: every }));
  const [owner] = cutPlace(tab ?? '', all.sections);
  return { ...lists.show({ tab, records, me: me.id }, chosen, folded), gathered, ignored, owner };
}
