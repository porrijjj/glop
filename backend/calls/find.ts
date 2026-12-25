import type { Gathered } from '#backend/cache/gathered.ts';
import type { Arrangement } from '#backend/cache/list.ts';
import type { Given } from '#calls/call.ts';
import type { find as definition } from '#calls/find.ts';
import { shownFor, tabCalled } from './asked.ts';
import type { Answers } from './does.ts';
import { portion } from './portion.ts';
import { eventsIn, recordsIn } from './shown/lines.ts';
import { Mentioned } from './shown/names.ts';
import { widest, widestValues } from './shown/widest.ts';

type Shown = Given<(typeof definition)['gives']>;

const arrangementOf = ({ filters, ...rest }: Arrangement): Shown['uses'] => ({
  ...rest,
  filters: Object.fromEntries(Array.from(filters, ([property, choices]) => [property, [...choices]])),
});

/** The types of what a tab has, or can have while it is empty, in the order of its collection. */
function typesOf(tab: Gathered): string[] {
  const { types } = tab.collection;
  const own = tab.property('type');
  if (types.length === 1 || !own) return [...types];
  const all = tab.isEmpty ? new Set(tab.tab.filter.get(own.id) ?? types) : tab.used(own);
  return types.filter((type) => all.has(type));
}

export const find: Answers<typeof definition> = (now, { tab, ...rest }) => {
  const asked = { ...rest, tab: tabCalled(now, tab) };
  const { gathered, list, headings: all, ignored } = shownFor(now, asked);
  const headings = asked.headings ? all : [];
  const mentioned = new Mentioned(now);
  const { lines, moved } = portion(all, asked, gathered.columns.id);
  const owner = asked.tab?.slice(0, asked.tab.lastIndexOf('/'));
  const types = typesOf(gathered);
  const { called } = gathered.collection;
  const isActivity = gathered.collection.types.includes('event');
  // In a tab for some asset types everybody knows where they come from
  const hasAreas = gathered.property('area') !== undefined && !gathered.tab.filter.has('asset-type');
  const shown = isActivity
    ? eventsIn(now, headings, lines, mentioned, { owner, hasAreas })
    : recordsIn(now, headings, lines, mentioned);
  for (const choices of list.uses.filters.values()) for (const choice of choices) mentioned.add(choice);
  return {
    version: now.version,
    count: list.items.length,
    of: gathered.items.length,
    types,
    ...(called !== undefined && types.length > 1 && { called }),
    uses: arrangementOf(list.uses),
    starts: arrangementOf(list.starts),
    ...(ignored.length > 0 && { ignored: [...ignored] }),
    nests: list.nests,
    columns: [...list.columns],
    ...(asked.headings && list.widest && { widest: widestValues(now, list.widest, mentioned) }),
    picture: isActivity ? null : widest(now, list.items, all),
    ...shown,
    moved,
    names: mentioned.all(),
  };
};
