/** What is folded in a tab, which all of its views share. */
import { memory, useMemory } from '#page/data/memory.ts';
import type { Folds } from '#page/pieces/fold.tsx';
import { withFold, type Key } from './with-fold.ts';

/** Gives what an arrow does. */
export function useFolds(place: string) {
  const [folds = [], change] = useMemory(memory.folds, place);
  return (key: Key) => (open: boolean, which: Folds) => change(withFold(folds, { key, open }, which));
}

export type OnFold = ReturnType<typeof useFolds>;
