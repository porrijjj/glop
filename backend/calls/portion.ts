/** The lines of a list that somebody asked for: the first ones under each heading, or those from some place on. */
import type { Heading } from '#backend/cache/arrange.ts';
import type { Asked } from './asked.ts';

/** More than fits on any screen. */
const MOST = 200;

type Line = Heading['lines'][number];

interface Placed {
  readonly line: Line;
  readonly key: string;
  readonly under: string;
  readonly at: number;
}

const within = (key: string, next: string) => (key === '' ? next : `${key}/${next}`);

/** Where a list goes on. */
interface Start {
  readonly heading: number;
  readonly at: number;
}

export function portion(
  headings: readonly Heading[],
  { under, from, take }: Pick<Asked, 'under' | 'from' | 'take'>,
  idOf: (item: number) => string,
): Placed[] {
  const keyOf = ({ item, up }: Line, heading: string): string => within(up ? keyOf(up, heading) : heading, idOf(item));

  /** A line can be named by its key, or by the record in it. */
  function startAt(name: string): Start | undefined {
    for (const [heading, { key, lines }] of headings.entries()) {
      if (under !== undefined && key !== under) continue;
      const at = lines.findIndex((line) => {
        const id = idOf(line.item);
        return id === name || (name.endsWith(id) && keyOf(line, key) === name);
      });
      if (at >= 0) return { heading, at };
    }
    return undefined;
  }

  const first = under === undefined ? 0 : headings.findIndex(({ key }) => key === under);
  const start = typeof from === 'string' ? startAt(from) : { heading: first, at: from ?? 0 };
  if (!start || start.heading < 0) return [];
  const placed: Placed[] = [];
  for (const [i, { key, lines }] of headings.entries()) {
    if (i < start.heading || (under !== undefined && key !== under)) continue;
    const at = i === start.heading ? start.at : 0;
    const own = lines.slice(at, at + Math.min(take, MOST - placed.length));
    placed.push(...own.map((line, n) => ({ line, key: keyOf(line, key), under: key, at: at + n })));
  }
  return placed;
}
