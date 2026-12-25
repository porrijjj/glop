/** What is in a file that an asset lists. */
import { createHash } from 'node:crypto';
import { closeSync, openSync, readSync } from 'node:fs';
import type { Found } from '#backend/rules/disk.ts';

const PIECE = 1 << 20;
/** Git takes a file without a zero up to here for text. */
const START = 8000;

export const hashOf = (content: string | Buffer): string => createHash('sha256').update(content).digest('hex');

/** What a text would be with each way to end a line. */
function lineEndingsOf(text: Buffer): string[] {
  const lines = text.toString('latin1').replaceAll('\r\n', '\n'); // one letter for each byte, so none is lost
  return [lines, lines.replaceAll('\n', '\r\n')].map((one) => hashOf(Buffer.from(one, 'latin1')));
}

/** Reads a file piece by piece, since a video can be bigger than what fits into memory. Only a text is kept whole. */
export function contentOf(file: string): Found {
  const from = openSync(file, 'r');
  try {
    const hash = createHash('sha256');
    const text: Buffer[] = [];
    let isText = true;
    for (let first = true; ; first = false) {
      const piece = Buffer.alloc(PIECE);
      const own = piece.subarray(0, readSync(from, piece));
      if (own.length === 0) break;
      if (first) isText = !own.subarray(0, START).includes(0);
      if (isText) text.push(own);
      hash.update(own);
    }
    return { sha256: hash.digest('hex'), lineEndings: isText ? lineEndingsOf(Buffer.concat(text)) : [] };
  } finally {
    closeSync(from);
  }
}
