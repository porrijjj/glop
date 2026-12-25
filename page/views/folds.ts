/** What is folded in a tab, which all of its views share. */
import { memory, useMemory } from '#page/data/memory.ts';
import type { Folds } from '#page/pieces/fold.tsx';
import { withFold, type Key } from './with-fold.ts';

/** Gives what an arrow does. */
export function useFolds(place: string) {
  const [folds = [], change] = useMemory(memory.folds, place);
  return (key: Key) => (open: boolean, which: Folds) => change(withFold(folds, { key, open }, which));
}

/** The same for what is closed until somebody opens it. The page alone knows whether it is, since no call asks. */
export function useOpened(place: string) {
  const [folds = [], change] = useMemory(memory.folds, place);
  return (key: Key) => ({
    open: folds.findLast((fold) => fold.key === key || fold.key === '')?.open ?? false,
    onFold: (open: boolean, which: Folds) => change(withFold(folds, { key, open }, which, false)),
  });
}

export type OnFold = ReturnType<typeof useFolds>;
