import { readSync } from 'node:fs';
import type { Content } from './type-code.ts';

/** An open file as its type reads it. */
export const contentOf = (file: number, size: number): Content => ({
  size,
  read: (from, length) => {
    const piece = Buffer.alloc(Math.max(0, Math.min(length, size - from)));
    return piece.subarray(0, readSync(file, piece, 0, piece.length, from));
  },
});
