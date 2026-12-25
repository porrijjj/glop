/** What only the type of an open file finds out about it, for what stands beside the file. */
import { useCallback, useState } from 'react';
import type { Pane } from '#page/pieces/file-type.ts';

/** How large or long each file is. */
export function useMeasured() {
  const [first, learnFirst] = useState<Pane['measured']>();
  const [second, learnSecond] = useState<Pane['measured']>();
  return [
    [first, second],
    [learnFirst, learnSecond],
  ] as const;
}

/** The names of the movements in it. The same ones again are no change. */
export function useClips() {
  const [clips, set] = useState<readonly string[]>([]);
  const learn = useCallback(
    (names: readonly string[] = []) => set((was) => (String(was) === String(names) ? was : names)),
    [],
  );
  return [clips, learn] as const;
}
