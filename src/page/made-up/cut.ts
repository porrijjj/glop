/** Cuts what somebody asks for out of whole lists, as `find` was asked for it. */
import type { Asked, Found } from './arrange.ts';

/** A line that isn't cut yet, so it doesn't say where it stands. One about a record can be asked for by that. */
interface Uncut {
  key: string;
  row?: { id: string };
}
export interface Whole<L> {
  group: Found['groups'][number];
  lines: readonly L[];
}

const show = <L>({ group: { key: under }, lines }: Whole<L>, from: number, take: number) =>
  lines.slice(from, from + take).map((line, i) => Object.assign({}, line, { under, at: from + i }));

/** Some lines of each list, and how far what they follow has moved. */
export function cut<L extends Uncut>(all: readonly Whole<L>[], { under, from, take, stretches }: Asked) {
  if (stretches) return stretched(all, stretches);
  let left = 200;
  const lines = all.flatMap((list) => {
    if (under !== undefined && list.group.key !== under) return [];
    const of = ({ key, row }: L) => key === from || (row !== undefined && row.id === from);
    const start = typeof from === 'string' ? list.lines.findIndex(of) : (from ?? 0);
    const some = start < 0 ? [] : show(list, start, Math.min(take, left));
    left -= some.length;
    return some;
  });
  return { lines, moved: {} };
}

function stretched<L extends Uncut>(all: readonly Whole<L>[], stretches: NonNullable<Asked['stretches']>) {
  const listOf = (under: string) => all.find(({ group: { key } }) => key === under);
  const moved: Record<string, number> = {};
  for (const { under, follow } of stretches) {
    const list = listOf(under);
    if (!list || !follow || under in moved) continue;
    const places = new Map(list.lines.map(({ key }, at) => [key, at]));
    moved[under] = movedBy(
      follow.lines.map((line) => places.get(line)),
      follow.at,
    );
  }
  const lines = stretches.flatMap(({ under, from, take }) => {
    const list = listOf(under);
    return list ? show(list, Math.max(0, from + (moved[under] ?? 0)), take) : [];
  });
  return { lines, moved };
}

/** By how many lines most of these moved, which stood one after another from `at` on. */
function movedBy(now: readonly (number | undefined)[], at: number) {
  const votes = new Map<number, number>();
  for (const [i, place] of now.entries()) {
    if (place !== undefined) votes.set(place - at - i, (votes.get(place - at - i) ?? 0) + 1);
  }
  const most = Math.max(...votes.values());
  return [...votes].find(([, count]) => count === most)?.[0] ?? 0;
}
