import type { Group } from '#page/data/lines.ts';
import type { Held, memory } from '#page/data/memory.ts';
import type { Folds } from '#page/pieces/fold.tsx';

export type Key = Group['key'];
type Folded = Held<typeof memory.folds>;

/**
 * They count one after another, so what is said about everything makes all before it pointless. `start` is whether everything
 * is open while nothing is said, or null when some are and others aren't.
 */
export function withFold(
  folds: Folded,
  { key, open }: { key: Key; open: boolean },
  which: Folds,
  start: boolean | null = true,
): Folded | undefined {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- an empty key is the whole list
  if (which === 'all') return open === start ? undefined : [{ key: '' as Key, open, all: true }];
  const before = folds.filter((fold) => fold.key !== key || (which === 'this' && fold.all === true));
  return [...before, { key, open, ...(which === 'under' && { all: true }) }];
}
