import type { Gathered } from '#backend/cache/gathered.ts';
import type { Arrangement, List } from '#backend/cache/list.ts';
import type { Given } from '#calls/call.ts';
import type { find as definition } from '#calls/find.ts';
import { shownFor } from './asked.ts';
import type { Answers } from './does.ts';
import { portion } from './portion.ts';
import { eventOf } from './shown/event.ts';
import { Mentioned } from './shown/names.ts';
import { rowOf } from './shown/row.ts';

const arrangementOf = ({ filters, ...rest }: Arrangement): Given<(typeof definition)['gives']>['uses'] => ({
  ...rest,
  filters: Object.fromEntries(Array.from(filters, ([property, choices]) => [property, [...choices]])),
});

/** The types of what a tab has, in the order of its collection. */
function typesOf(tab: Gathered): string[] {
  const { types } = tab.collection;
  if (tab.items.length === 0) return [];
  const own = tab.property('type');
  if (types.length === 1 || !own) return [...types];
  const all = tab.used(own);
  return types.filter((type) => all.has(type));
}

/** Those a card or a table shows that say something here. The epic of an epic is itself, which says nothing. */
function columnsOf({ collection, column, columns }: Gathered, { items }: List): string[] {
  const { properties, shows } = collection;
  return [...properties.filter(({ id }) => id === 'status'), ...properties.filter(({ id }) => id !== 'status')]
    .filter(({ id }) => shows.includes(id))
    .filter(({ id }) => {
      const own = column(id);
      return items.some((item) => own.valuesOf(item).some((value) => value !== columns.id(item)));
    })
    .map(({ id }) => id);
}

export const find: Answers<typeof definition> = (now, asked) => {
  const { gathered, list, headings } = shownFor(now, asked);
  const { columns } = gathered;
  const owner = asked.tab?.slice(0, asked.tab.lastIndexOf('/'));
  const mentioned = new Mentioned(now);
  const isActivity = gathered.collection.types.includes('event');
  const lines = portion(headings, asked, (item) => columns.id(item)).map(({ line, key, under, at }) => {
    const { item, depth, children, open } = line;
    const place = { key, under, at, depth, children, open };
    return isActivity
      ? Object.assign(place, { event: eventOf(now, item, mentioned, owner) })
      : Object.assign(place, { row: rowOf(now, item, mentioned) });
  });
  const groups = headings.map(({ key, value, item, depth, count, open, lines: { length } }) =>
    Object.assign(
      { key, depth, count, lines: length, open },
      value && { value },
      item !== undefined && { row: rowOf(now, item, mentioned) },
    ),
  );
  for (const choices of list.uses.filters.values()) for (const choice of choices) mentioned.add(choice);
  return {
    version: now.version,
    count: list.items.length,
    of: gathered.items.length,
    types: typesOf(gathered),
    uses: arrangementOf(list.uses),
    starts: arrangementOf(list.starts),
    columns: columnsOf(gathered, list),
    picture: null,
    groups,
    lines,
    names: mentioned.all(),
  };
};
