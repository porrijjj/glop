import type { Gathered } from '#backend/cache/gathered.ts';
import { recordsOf } from '#backend/cache/records-of.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Now } from '#backend/cache/now.ts';
import { ME, type Property } from '#backend/cache/properties.ts';
import type { Picks } from '#backend/cache/tabs.ts';
import { calledIn } from './meant.ts';
import { forEveryone } from '#backend/files/guide.ts';
import { plain } from './shown/plain.ts';
import { isWholeIn } from './shown/row.ts';

const isChoice = ({ kind }: Property) => kind === 'choice';

/** The properties somebody asks about. Without a tab, also those of users and of all else that isn't work. */
export function propertiesOf(
  { setup }: Now,
  gathered: Gathered,
  called: readonly string[],
  isInTab: boolean,
): Property[] {
  const all = gathered.collection.properties.filter(isChoice);
  const others = isInTab ? [] : setup.collections.properties.filter(isChoice);
  return called.map((one) => {
    const property = calledIn(all, one) ?? calledIn(others, one);
    if (!property) throw new Refused(`No choices found for ${one}`);
    return property;
  });
}

export interface Wanted {
  /** What somebody filters by when they ask about a list. Otherwise it is about everything that can be given. */
  readonly picks: Picks | undefined;
  /** The words in the names to look for. */
  readonly words: readonly string[];
  readonly take: number;
}

interface Some {
  readonly ids: readonly string[];
  readonly count: number;
}

/** The choices to filter by. What goes with other types than those picked is left out, unless it is on itself. */
export function choicesOf(gathered: Gathered, property: Property, picks: Picks): string[] {
  const on = [picks.filters, picks.not].flatMap((all) => all.get(property.id) ?? []);
  const me = gathered.isForMe(property) ? [ME.id] : [];
  const offered = new Set([...me, ...gathered.filterable(property, picks), ...on]);
  const all = new Set([...me, ...gathered.inMenu(property, on).map(({ id }) => id), '']);
  return [...all].filter((id) => offered.has(id));
}

const NONE: Picks = { filters: new Map(), not: new Map() };

/** The first choices of a property, and how many there are. Nobody can be given an archived user, or a guide that everybody gets. */
export function someOf({ db, setup }: Now, gathered: Gathered, property: Property, wanted: Wanted): Some {
  const { picks, words, take } = wanted;
  const { choices, from, who, of } = property;
  const named = who ? 'user' : from;
  const types = named === undefined ? of : [named];
  if (!picks && !choices && types) {
    const archived = setup.users.filter((user) => user.archived).map(({ id }) => id);
    const without = [...archived, ...forEveryone(setup.guides)];
    return recordsOf(db, { types, words, without, take });
  }
  const isWhole = !picks && choices !== undefined;
  const all = isWhole ? gathered.inMenu(property).map(({ id }) => id) : choicesOf(gathered, property, picks ?? NONE);
  if (words.length === 0) return { ids: all.slice(0, take), count: all.length };
  const names = new Map(gathered.options(property).map(({ id, name }) => [id, name]));
  const found = all.filter((id) => {
    const name = names.get(id) ?? gathered.known(property, id)?.name ?? '';
    return words.every((word) => name.toLowerCase().includes(word));
  });
  return { ids: found.slice(0, take), count: found.length };
}

/** The words of those whose description says when to use them. Any other description is about something else, and can be long. */
export function aboutsOf({ items, setup }: Now, ids: readonly string[]): Record<string, string> {
  const found = items.numbers(new Set(ids));
  items.fetch(found.values());
  return Object.fromEntries(
    Array.from(found).flatMap(([id, item]) => {
      const { type, row } = items.record(item);
      return row.about !== undefined && isWholeIn(setup, type) ? [[id, plain(row.about)] as const] : [];
    }),
  );
}
