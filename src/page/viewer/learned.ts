/** What only the type of an open file finds out about it, for what stands beside the file. */
import { useCallback, useMemo, useState } from 'react';
import type { Pane } from '#page/pieces/file-type.ts';

type Measured = Pane['measured'];

/** Hears what a type found out. */
export interface Hears {
  /** How large or long each file is. */
  readonly measured: readonly [(measured: Measured) => void, (measured: Measured) => void];
  /** Which movements a model has. */
  readonly clips: (names: readonly string[] | undefined) => void;
  /** Whether it has Display options. */
  readonly options: (has: boolean) => void;
}

export function useLearned() {
  const [first, learnFirst] = useState<Measured>();
  const [second, learnSecond] = useState<Measured>();
  const [clips, setClips] = useState<readonly string[]>([]);
  const [hasOptions, learnOptions] = useState(false);
  // The same names again are no change
  const learnClips = useCallback(
    (names: readonly string[] = []) => setClips((was) => (String(was) === String(names) ? was : names)),
    [],
  );
  const hears = useMemo(
    (): Hears => ({ measured: [learnFirst, learnSecond], clips: learnClips, options: learnOptions }),
    [learnClips],
  );
  return { measured: [first, second], clips, hasOptions, hears };
}
