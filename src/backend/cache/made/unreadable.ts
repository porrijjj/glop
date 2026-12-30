/** What the cache keeps of a record that stands nowhere, because nobody can read it or somebody deleted it. */
import type { Found } from '#backend/files/look.ts';
import { isAlong } from '#backend/files/places.ts';
import { notOpen, type Problem } from '#backend/files/problems.ts';
import type { SavedRecord } from '#backend/files/read.ts';
import type { Item, Kind } from '#backend/cache/item.ts';
import { sortKey } from '#backend/cache/order.ts';
import { type Sentence } from '#backend/rules/sentence.ts';
import { INVALID } from '#backend/rules/statuses.ts';

type Placed = Pick<Found, 'id' | 'place'>;

/** The words that its folder was called after. */
const wordsOf = ({ id, place }: Placed) =>
  place
    .slice(place.lastIndexOf('/') + 1, -id.length)
    .replaceAll('-', ' ')
    .trim();

/** Whether something that nobody can read could say where a record stands. */
export const isLost = (problems: readonly Problem[]): boolean => problems.some((one) => one.isLost === true);

export const told = (problems: readonly Problem[]): string[] => problems.map(({ place, why }) => `${place}: ${why}`);

/** What of a record nobody can look into, so there can be more of it than anybody knows. */
export const hiddenIn = (shut: ReadonlyMap<string, string>, record: string): string[] =>
  told(
    Array.from(shut, ([place, code]) => ({ place, why: notOpen(code) })).filter(({ place }) => isAlong(place, record)),
  );

interface Known {
  readonly name: string | undefined;
  readonly kind: Kind;
  readonly problems: readonly Sentence[];
}

export function unreadable(found: Placed, { name = wordsOf(found) || found.id, kind, problems }: Known): Item {
  return {
    id: found.id,
    kind,
    record: found.id,
    name,
    order: sortKey(name),
    words: [name],
    facts: { status: INVALID.id },
    row: { place: found.place, problems },
    own: { name, row: { status: { id: INVALID.id, category: INVALID.category } }, names: {} },
  };
}

/** What the cache keeps of a deleted record, so whatever still names it can say what it was. */
export const deletedItem = ({ id, type, text: { name } }: SavedRecord): Item => ({
  id,
  kind: 'deleted',
  type,
  record: id,
  name,
  order: sortKey(name),
  words: [],
  facts: {},
  row: {},
  own: { name, row: {}, names: {}, isDeleted: true },
});
