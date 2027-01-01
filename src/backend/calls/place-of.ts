/** Where somebody looks for records. */
import type { Asked } from '#backend/cache/everything.ts';
import { recordNamed } from '#backend/cache/named.ts';
import { cutPlace } from '#backend/cache/sections.ts';
import { isCalled } from '#backend/rules/names.ts';
import { allBrought } from '#backend/rules/whole-ids.ts';
import type { Taken } from '#calls/call.ts';
import type { find } from '#calls/find.ts';
import type { Asking } from './does.ts';
import { calledIn } from './meant.ts';

/**
 * A tab, or a section of a record, which somebody can name like everywhere else. Of one that an extension brings, its own ID
 * is enough while the record has no other that is called the same.
 */
export function tabCalled({ all, db, items }: Asking, tab: string | undefined): string | undefined {
  const [owner, id] = cutPlace(tab ?? '', all.sections);
  const meant = allBrought(
    all.sections.map((one) => ({ id: one.tab.id, name: one.tab.name, types: one.types })),
    id,
  );
  if (owner === '' || meant.length === 0 || all.pages.some((page) => page.id === owner)) return tab;
  const { id: record, type = '' } = items.record(recordNamed(db, owner));
  const its = meant.filter(({ types }) => !types || types.includes(type));
  const [only = { id }] = its.length === 1 ? its : [];
  return `${record}/${only.id}`;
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
