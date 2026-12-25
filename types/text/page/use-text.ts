/** Brings the words of a text file. */
import { useEffect, useEffectEvent, useState } from 'react';
import type { Cover } from '#calls/shapes/files.ts';
import type { Load, Pane } from '#page/pieces/file-type.ts';
import { LARGEST } from './largest.ts';

export const isTooLarge = ({ bytes = 0 }: Cover) => bytes > LARGEST;

interface Brought {
  text?: string;
  /** Where the words are from. */
  url?: string;
  /** The save that can't be read. */
  damaged?: string;
  share?: number;
}

/** The words before stay until those of a new save are there. `most` is for only the first bytes of it. */
export function useText(file: Cover, load: Load, { near = true, most }: { near?: boolean; most?: number }) {
  const [{ text, url: from, damaged, share }, set] = useState<Brought>({});
  const url = isTooLarge(file) ? undefined : file.url;
  const isWanted = near && url !== undefined && url !== from && url !== damaged;
  const bring = useEffectEvent((at: string, signal: AbortSignal) =>
    load(at, {
      signal,
      ...(most !== undefined && { piece: { from: 0, length: most } }),
      told: (loaded) => set((was) => ({ ...was, share: loaded })),
    }),
  );
  useEffect(() => {
    if (!isWanted) return () => {};
    const left = new AbortController();
    bring(url, left.signal)
      .then((content) => content.text())
      .then(
        (words) => left.signal.aborted || set({ text: words, url }),
        () => left.signal.aborted || set((was) => ({ ...was, damaged: url })),
      );
    return () => left.abort();
  }, [isWanted, url]);
  const waiting = share === undefined ? {} : { loaded: share };
  const state: Pane['state'] =
    url !== undefined && url === damaged ? 'damaged' : url === undefined || url === from ? 'there' : waiting;
  return { text, state };
}
