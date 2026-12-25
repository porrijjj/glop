/** Finds how each type of file looks. The extension that brings it has the code for that, which is loaded with its first file. */
import { createContext, use, useCallback, useEffect, useState } from 'react';
import type { FileType, Load } from '#page/pieces/file-type.ts';
import { codeOf, type Drawn } from './code.ts';

export interface Look extends FileType {
  /** The extension that brings it. */
  readonly by: string;
}

interface Drawing {
  readonly types: readonly { readonly id: string; readonly drawn?: Drawn }[];
  /** Views, sections and properties. */
  readonly others: readonly { readonly drawn?: Drawn }[];
  readonly load: Load;
}
/** What draws files, views, sections and values here. */
export const DrawingContext = createContext<Drawing | null>(null);

const NONE = Promise.resolve<undefined>(void 0);

/** The same promise each time, so `use` can wait for it. */
function lookIn(all: Drawing | null, id: string): Promise<Look | undefined> {
  const drawn = all?.types.find((one) => one.id === id)?.drawn;
  if (!all || !drawn) return NONE;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- whoever writes one follows what `for-extensions.ts` says
  return codeOf(drawn, all.load, (type) => ({ ...(type as FileType), by: drawn.by }));
}

/** Nothing for a type that only glop's backend knows. */
export function useLookOf(): (id: string) => Promise<Look | undefined> {
  const all = use(DrawingContext);
  return useCallback((id) => lookIn(all, id), [all]);
}

/** What draws a type. Another address of its code is a reason to try again what failed before. */
export const useDrawn = (id: string): Drawn | undefined =>
  use(DrawingContext)?.types.find((one) => one.id === id)?.drawn;

/** The same for what doesn't wait: `isKnown` says whether it is there yet. Nothing else tells when it can't be loaded. */
export function useLook(id: string | null | undefined) {
  const lookOf = useLookOf();
  const [found, setFound] = useState<{ id: string; look?: Look | undefined }>();
  useEffect(() => {
    let isWanted = true;
    if (typeof id === 'string') {
      const know = (look?: Look) => isWanted && setFound({ id, look });
      lookOf(id).then(know, () => know());
    }
    return () => {
      isWanted = false;
    };
  }, [id, lookOf]);
  const isKnown = typeof id !== 'string' || found?.id === id;
  return { isKnown, look: isKnown ? found?.look : undefined };
}
