/** What the cache keeps of a record while nobody can say where it stands. */
import type { Found } from '#backend/files/look.ts';
import type { Problem } from '#backend/files/problems.ts';
import type { Item, Kind, Own } from '#backend/cache/item.ts';
import { sortKey } from '#backend/cache/order.ts';

/** The words that its folder was called after. */
const wordsOf = ({ id, place }: Found) =>
  place
    .slice(place.lastIndexOf('/') + 1, -id.length)
    .replaceAll('-', ' ')
    .trim();

/** Whether something that nobody can read could say where a record stands. */
export const isLost = (problems: readonly Problem[]): boolean => problems.some((one) => one.isLost === true);

export const told = (problems: readonly Problem[]): string[] => problems.map(({ place, why }) => `${place}: ${why}`);

export const INVALID = { id: 'invalid', category: 'in-progress' } as const satisfies Own['row']['status'];

interface Known {
  readonly name: string | undefined;
  readonly kind: Kind;
  readonly problems: readonly string[];
}

export function unreadable(found: Found, { name = wordsOf(found) || found.id, kind, problems }: Known): Item {
  return {
    id: found.id,
    kind,
    area: '',
    record: found.id,
    name,
    order: sortKey(name),
    words: [name],
    facts: { status: INVALID.id },
    row: { place: found.place, problems },
    own: { name, row: { status: INVALID }, names: {} },
  };
}
