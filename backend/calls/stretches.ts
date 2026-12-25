/** Lines that somebody has on screen, wherever they stand now. */
import type { Heading } from '#backend/cache/arrange.ts';
import type { Asked } from './asked.ts';
import { type IdOf, keyOf, linesFrom, type Placed } from './placed.ts';

type Stretch = NonNullable<Asked['stretches']>[number];
type Follow = NonNullable<Stretch['follow']>;

/** What a key can end with: the ID of a record, or that of an event, which has the record it happened to in front. */
const ends = (key: string) => [-1, -2].map((from) => key.split('/').slice(from).join('/'));

/**
 * By how many lines most of them moved, so most of what is on screen stays where it is, whatever jumped. With as many of
 * two kinds the first one counts, and when none is left, nothing moved.
 */
function movedBy({ key, lines }: Heading, { at, lines: keys }: Follow, idOf: IdOf): number {
  const wanted = new Set<string>(keys);
  const ids = new Set(keys.flatMap(ends));
  const places = new Map<string, number>();
  for (const [place, line] of lines.entries()) {
    if (!ids.has(idOf(line.item))) continue;
    const own = keyOf(line, key, idOf);
    if (wanted.has(own)) places.set(own, place);
  }
  const votes = new Map<number, number>();
  for (const [i, one] of keys.entries()) {
    const place = places.get(one);
    if (place !== undefined) votes.set(place - at - i, (votes.get(place - at - i) ?? 0) + 1);
  }
  const most = Math.max(...votes.values());
  return [...votes].find(([, count]) => count === most)?.[0] ?? 0;
}

/** The first `follow` of a heading counts for all its stretches. */
export function stretched(
  headings: readonly Heading[],
  stretches: readonly Stretch[],
  idOf: IdOf,
): { readonly lines: Placed[]; readonly moved: Record<string, number> } {
  const known = new Map(headings.map((heading) => [heading.key, heading]));
  const moved = new Map<string, number>();
  for (const { under, follow } of stretches) {
    const heading = known.get(under);
    if (heading && follow && !moved.has(under)) moved.set(under, movedBy(heading, follow, idOf));
  }
  const lines = stretches.flatMap(({ under, from, take }) => {
    const heading = known.get(under);
    return heading ? linesFrom(heading, Math.max(0, from + (moved.get(under) ?? 0)), take, idOf) : [];
  });
  return { lines, moved: Object.fromEntries(moved) };
}
