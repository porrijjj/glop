/** Where somebody looks for records. */
import type { Asked } from '#backend/cache/everything.ts';
import { recordNamed } from '#backend/cache/named.ts';
import { cutPlace } from '#backend/cache/sections.ts';
import { isCalled } from '#backend/rules/names.ts';
import type { Taken } from '#calls/call.ts';
import type { find } from '#calls/find.ts';
import type { Asking } from './does.ts';
import { calledIn } from './meant.ts';

/** A tab, or a section of a record, which somebody can name like everywhere else. */
export function tabCalled({ all, db, items }: Asking, tab: string | undefined): string | undefined {
  const [owner, id] = cutPlace(tab ?? '', all.sections);
  const isOfRecord = owner !== '' && all.sections.some((one) => one.tab.id === id);
  if (!isOfRecord || all.pages.some((page) => page.id === owner)) return tab;
  return `${items.record(recordNamed(db, owner)).id}/${id}`;
}

/** A tab or, without one, the list of the types that somebody filters by. */
export function placeOf(
  { setup, me }: Asking,
  { tab, filters = {} }: Pick<Taken<typeof find>, 'tab' | 'filters'>,
): Asked {
  if (tab !== undefined) return { tab, me: me.id };
  const type = setup.collections.properties.find(({ id }) => id === 'type');
  const types = Object.entries(filters)
    .flatMap(([called, all]) => (type && isCalled(called, type) ? all.map(String) : []))
    .flatMap((one) => calledIn(type?.choices ?? [], one)?.id ?? []);
  return { ...(types.length > 0 && { types }), me: me.id };
}
