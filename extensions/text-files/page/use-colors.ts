/** Asks for the colors of code. Until they are there, and when there are none, it is only words. */
import { useEffect, useState } from 'react';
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

const NONE: Colored['lines'] = [];

/** How long each piece of a line is and which kind it is, for as many lines as are done. */
export function useColors(name: string, text: string): Colored['lines'] {
  const [done, set] = useState({ text, lines: NONE });
  useEffect(
    () =>
      ask(name, text, (lines) => set((was) => ({ text, lines: was.text === text ? [...was.lines, ...lines] : lines }))),
    [name, text],
  );
  return done.text === text ? done.lines : NONE;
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
