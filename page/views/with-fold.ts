import type { Group } from '#page/data/lines.ts';
import type { Held, memory } from '#page/data/memory.ts';
import type { Folds } from '#page/pieces/fold.tsx';

export type Key = Group['key'];
type Folded = Held<typeof memory.folds>;

/** They count one after another, so what is said about everything makes all before it pointless. */
export function withFold(folds: Folded, { key, open }: { key: Key; open: boolean }, which: Folds): Folded | undefined {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- an empty key is the whole list
  if (which === 'all') return open ? undefined : [{ key: '' as Key, open, all: true }];
  const before = folds.filter((fold) => fold.key !== key || (which === 'this' && fold.all === true));
  return [...before, { key, open, ...(which === 'under' && { all: true }) }];
}
