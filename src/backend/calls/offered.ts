import type { Gathered } from '#backend/cache/gathered.ts';
import { recordsOf } from '#backend/cache/named.ts';
import type { Now } from '#backend/cache/now.ts';
import { ME, type Property } from '#backend/cache/properties.ts';
import type { Picks } from '#backend/cache/tabs.ts';
import { plain } from './shown/plain.ts';
import { isWholeIn } from './shown/row.ts';

/** The choices to filter by. What goes with other types than those picked is left out, unless it is on itself. */
export function choicesOf(gathered: Gathered, property: Property, picks: Picks): string[] {
  const on = [picks.filters, picks.not].flatMap((all) => all.get(property.id) ?? []);
  const me = gathered.isForMe(property) ? [ME.id] : [];
  const offered = new Set([...me, ...gathered.filterable(property, picks), ...on]);
  const all = new Set([...me, ...gathered.inMenu(property, on).map(({ id }) => id), '']);
  return [...all].filter((id) => offered.has(id));
}

/** Everything a record can be given for it, or nothing when anybody can say what they like. Nobody can choose an archived user. */
export function everyOf({ db, setup }: Now, gathered: Gathered, property: Property): string[] | undefined {
  const { choices, from, who, of } = property;
  if (choices) return gathered.inMenu(property).map(({ id }) => id);
  const named = who ? 'user' : from;
  const types = named === undefined ? of : [named];
  if (!types) return undefined;
  const archived = new Set(setup.users.filter((user) => user.archived).map(({ id }) => id));
  return recordsOf(db, types).filter((id) => !archived.has(id));
}

/** The words of those whose description says when to use them. Any other description is about something else, and can be long. */
export function wordsOf({ items, setup }: Now, ids: readonly string[]): Record<string, string> {
  const found = items.numbers(new Set(ids));
  items.fetch(found.values());
  return Object.fromEntries(
    Array.from(found).flatMap(([id, item]) => {
      const { type, row } = items.record(item);
      return row.about !== undefined && isWholeIn(setup, type) ? [[id, plain(row.about)] as const] : [];
    }),
  );
}
