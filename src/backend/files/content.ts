/** Has the code of a type measure a file, which it can only do with a real one on this computer. */
import { closeSync, fstatSync, openSync, readSync } from 'node:fs';
import { type Measured, measureWith, type TypeCode } from './type-code.ts';

/** `at` is the full path of the file. */
export function measuredAt(at: string, code: TypeCode): Measured | undefined {
  const file = openSync(at, 'r');
  try {
    const { size } = fstatSync(file);
    return measureWith(code, {
      size,
      read: (from, length) => {
        const piece = Buffer.alloc(Math.max(0, Math.min(length, size - from)));
        return piece.subarray(0, readSync(file, piece, 0, piece.length, from));
      },
    });
  } finally {
    closeSync(file);
  }
}

/** The first bytes of a file, or all when it has fewer. */
export function startOf(at: string, most: number): Buffer {
  const file = openSync(at, 'r');
  try {
    const piece = Buffer.alloc(Math.min(most, fstatSync(file).size));
    return piece.subarray(0, readSync(file, piece, 0, piece.length, 0));
  } finally {
    closeSync(file);
  }
}

/** Whether nobody could read it, rather than that its type stumbled over it. */
export const isUnread = (error: unknown): boolean => error instanceof Error && 'errno' in error;
