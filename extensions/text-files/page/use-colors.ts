/** Asks for the colors of code. When there are none, it is only words. */
import { useEffect, useState, type RefObject } from 'react';
import type { Asked, Colored } from './color.ts';
import { KINDS, type Piece } from './kinds.ts';

/** Reading a grammar takes long, so the thread stays for the next file, and then gives all its memory back. */
const STAYS = 20_000;

let worker: Worker | undefined;
let leaving: ReturnType<typeof setTimeout> | undefined;
let last = 0;
const hears = new Map<number, (lines: Colored['lines']) => void>();

function thread(): Worker {
  clearTimeout(leaving);
  if (worker) return worker;
  worker = new Worker(new URL('color.ts', import.meta.url), { type: 'module' });
  worker.addEventListener('message', ({ data: { id, lines } }: MessageEvent<Colored>) => hears.get(id)?.(lines));
  worker.addEventListener('error', () => {
    worker?.terminate();
    worker = undefined;
    for (const told of hears.values()) told([]);
  });
  return worker;
}

/** Tells the colors of its lines, the first ones first. Gives back how to stop. */
function ask(name: string, text: string, told: (lines: Colored['lines']) => void): () => void {
  last += 1;
  const id = last;
  hears.set(id, told);
  thread().postMessage({ id, name, text } satisfies Asked);
  return () => {
    hears.delete(id);
    worker?.postMessage({ id } satisfies Asked);
    if (hears.size > 0) return;
    clearTimeout(leaving);
    leaving = setTimeout(() => {
      worker?.terminate();
      worker = undefined;
    }, STAYS);
  };
}

/** A text. When it has colors, also how long each piece of a line is and which kind it is, for as many lines as are done. */
export interface Words {
  readonly text: string;
  readonly colors?: Colored['lines'];
}

export interface Sight {
  /** How much of a text is above the lower edge of what is in sight, from 0 to 1. */
  readonly share: number;
}

/** The words before stay until all that is in sight of the new ones has its colors, so nobody sees them without. */
export function useColors(
  name: string,
  text: string | undefined,
  isColored: boolean,
  now?: RefObject<Sight>,
): Words | undefined {
  const [done, set] = useState<Words>();
  useEffect(() => {
    if (text === undefined || !isColored) return () => {};
    let colors: Colored['lines'] = [];
    const count = text.split('\n').length;
    return ask(name, text, (lines) => {
      colors = [...colors, ...lines];
      const isEnd = lines.length === 0;
      if (!isEnd && colors.length < count * (now?.current.share ?? 0)) return;
      set((was) => (was?.text === text && (was.colors?.length ?? 0) > colors.length ? was : { text, colors }));
    });
  }, [name, text, isColored, now]);
  if (isColored) return done;
  return text === undefined ? undefined : { text };
}

/** The pieces of a line. */
export function cut(line: string, colored: readonly number[] = []): Piece[] {
  if (colored.length === 0) return [[line, 'plain']];
  let at = 0;
  return colored.flatMap((length, i): Piece[] => {
    if (i % 2 === 1) return [];
    at += length;
    return [[line.slice(at - length, at), KINDS[colored[i + 1] ?? 0] ?? 'plain']];
  });
}
