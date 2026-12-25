/** Finds how each type of file looks. The extension that brings it has the code for that, which is loaded with its first file. */
import { createContext, use, useCallback, useEffect, useState } from 'react';
import type { FileType, Load } from '#page/pieces/file-type.ts';
import { styled } from './styled.ts';

export interface Look extends FileType {
  /** The extension that brings it. */
  readonly by: string;
}

export interface Drawn {
  /** The extension that brings it. */
  readonly by: string;
  /** The address of its code, which is another one as soon as that changed. */
  readonly code: string;
  readonly style?: string;
}
interface Drawing {
  readonly types: readonly { readonly id: string; readonly drawn?: Drawn }[];
  readonly load: Load;
}
/** What draws files here. */
export const DrawingContext = createContext<Drawing | null>(null);

/** After how long the next file of a type tries again to load its code, in milliseconds. Asking at once would never end. */
const LATER = 5000;
const loading = new Map<string, Promise<Look | undefined>>();
const NONE = Promise.resolve<undefined>(void 0);

async function lookFrom({ by, code, style }: Drawn, load: Load): Promise<Look> {
  const [found] = await Promise.all([
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- whoever writes one follows what `for-extensions.ts` says
    import(/* @vite-ignore */ code) as Promise<{ default: FileType }>,
    style === undefined ? undefined : styled(by, style, load),
  ]);
  return { ...found.default, by };
}

/** The same promise each time, so `use` can wait for it. */
function lookIn(all: Drawing | null, id: string): Promise<Look | undefined> {
  const drawn = all?.types.find((one) => one.id === id)?.drawn;
  if (!all || !drawn) return NONE;
  const known = loading.get(drawn.code);
  if (known) return known;
  const look = lookFrom(drawn, all.load);
  loading.set(drawn.code, look);
  look.catch(() => setTimeout(() => loading.delete(drawn.code), LATER));
  return look;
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
