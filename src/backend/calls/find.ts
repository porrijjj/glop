import type { Filters, Gathered } from '#backend/cache/gathered.ts';
import type { Arrangement } from '#backend/cache/starts.ts';
import type { Given } from '#calls/call.ts';
import type { find as definition } from '#calls/find.ts';
import { shownFor, tabCalled } from './asked.ts';
import type { Answers } from './does.ts';
import { portion } from './portion.ts';
import { eventsIn, recordsIn } from './shown/lines.ts';
import { Mentioned } from './shown/names.ts';
import { widest, widestValues } from './shown/widest.ts';

type Shown = Given<(typeof definition)['gives']>;

const byProperty = (filters: Filters) =>
  Object.fromEntries(Array.from(filters, ([property, choices]) => [property, [...choices]]));
const arrangementOf = ({ filters, not, ...rest }: Arrangement): Shown['uses'] => ({
  ...rest,
  filters: byProperty(filters),
  not: byProperty(not),
});

/** The types of what a tab has, or can have while it is empty, in the order of its collection. */
function typesOf(tab: Gathered): string[] {
  const { types } = tab.collection;
  const own = tab.property('type');
  if (types.length === 1 || !own) return [...types];
  const all = tab.isEmpty ? new Set(tab.asks.typesOf(types)) : tab.used(own);
  return types.filter((type) => all.has(type));
}

export const find: Answers<typeof definition> = (now, { tab, ...rest }) => {
  const asked = { ...rest, tab: tabCalled(now, tab) };
  const { gathered, list, headings: all, ignored, owner } = shownFor(now, asked);
  const headings = asked.headings ? all : [];
  const mentioned = new Mentioned(now);
  const { from } = asked;
  const start = typeof from === 'string' ? gathered.holding(from) : from;
  const { lines, moved } = portion(all, { ...asked, from: start }, gathered.columns.id);
  const types = typesOf(gathered);
  const { called, happened } = gathered.collection;
  const shown = happened
    ? eventsIn(now, headings, lines, mentioned, { owner, filter: gathered.tab.filter })
    : recordsIn(now, headings, lines, mentioned);
  for (const filters of [gathered.tab.filter, list.uses.filters, list.uses.not])
    for (const choice of Array.from(filters.values()).flat()) mentioned.add(choice);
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
    picture: happened ? null : widest(now, list.items, all, gathered.columns.hasCover),
    ...shown,
    moved,
    names: mentioned.all(),
  };
};
