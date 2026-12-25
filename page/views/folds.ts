/** What is folded in a tab, which all of its views share. */
import { memory, useMemory } from '#page/data/memory.ts';
import type { Folds } from '#page/pieces/fold.tsx';
import { withFold, type Key } from './with-fold.ts';

/** Gives what an arrow does. */
export function useFolds(place: string) {
  const [folds = [], change] = useMemory(memory.folds, place);
  return (key: Key) => (open: boolean, which: Folds) => change(withFold(folds, { key, open }, which));
}

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- what the page folds by itself gets its keys here
const keyOf = (name: string) => name as Key;

/**
 * The same for what the page alone knows whether it is open, since no call asks. `start` is how it is until somebody turns
 * it. What is under one has a name that goes on from it, as in `pass/outline`.
 */
export function useOpened(place: string) {
  const [folds = [], change] = useMemory(memory.folds, place);
  return (name: string, start = false) => {
    const isSaid = ({ key, all = false }: (typeof folds)[number]) =>
      key === '' || key === name || (all && name.startsWith(`${key}/`));
    return {
      open: folds.findLast(isSaid)?.open ?? start,
      onFold: (open: boolean, which: Folds) => change(withFold(folds, { key: keyOf(name), open }, which, null)),
    };
  };
}

export type Opened = ReturnType<typeof useOpened>;
export type OnFold = ReturnType<typeof useFolds>;
