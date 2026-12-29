/** The lines of a list that somebody asked for: the first ones under each heading, those from some place on, or stretches. */
import type { Heading } from '#backend/cache/arrange.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Asked } from './asked.ts';
import { type IdOf, keyOf, linesFrom, type Placed } from './placed.ts';
import { stretched } from './stretches.ts';

/** More than fits on any screen. */
const MOST = 200;

/** Where a list goes on. */
interface Start {
  readonly heading: number;
  readonly at: number;
}

/** A line can be named by its key, or by the record in it. */
function startAt(headings: readonly Heading[], name: string, under: string | undefined, idOf: IdOf): Start | undefined {
  for (const [heading, { key, lines }] of headings.entries()) {
    if (under !== undefined && key !== under) continue;
    const at = lines.findIndex((line) => {
      const id = idOf(line.item);
      return id === name || (name.endsWith(id) && keyOf(line, key, idOf) === name);
    });
    if (at >= 0) return { heading, at };
  }
  return undefined;
}

function firsts(headings: readonly Heading[], { under, from, take }: Asked, idOf: IdOf): Placed[] {
  const first = under === undefined ? 0 : headings.findIndex(({ key }) => key === under);
  const start = typeof from === 'string' ? startAt(headings, from, under, idOf) : { heading: first, at: from ?? 0 };
  if (!start || start.heading < 0) return [];
  const placed: Placed[] = [];
  for (const [i, heading] of headings.entries()) {
    if (i < start.heading || (under !== undefined && heading.key !== under)) continue;
    const at = i === start.heading ? start.at : 0;
    placed.push(...linesFrom(heading, at, Math.min(take, MOST - placed.length), idOf));
  }
  return placed;
}

/**
 * `moved` says by how many lines the stretches of a heading moved with what they follow. When a new list ends before all of
 * them, it has its first lines instead.
 */
export function portion(
  headings: readonly Heading[],
  asked: Asked,
  idOf: IdOf,
): { readonly lines: readonly Placed[]; readonly moved: Record<string, number> } {
  const { stretches, under, from } = asked;
  if (!stretches) return { lines: firsts(headings, asked, idOf), moved: {} };
  if ((under ?? from) !== undefined) throw new Refused('Cannot combine under or from with stretches');
  const found = stretched(headings, stretches, idOf);
  const isPast = asked.headings && found.lines.length === 0;
  return isPast ? { lines: firsts(headings, asked, idOf), moved: {} } : found;
}
