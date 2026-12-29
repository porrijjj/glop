/** What is in a file that a record lists. */
import { createHash } from 'node:crypto';
import { closeSync, openSync, readSync } from 'node:fs';
import { pointerIn } from '#backend/files/pointer.ts';
import type { Found } from '#backend/rules/disk.ts';
import { atOnce, type Steps } from './database.ts';

const PIECE = 1 << 20;
/** Git takes a file without a zero up to here for text. */
const START = 8000;

export const hashOf = (content: string | Buffer): string => createHash('sha256').update(content).digest('hex');

/** What a text would be with each way to end a line. */
class Lines {
  readonly #hashes = ['\n', '\r\n'].map((end) => ({ end, hash: createHash('sha256') }));
  /** The next piece can say that this is half of the end of a line. */
  #half = '';

  add(piece: Buffer): void {
    const text = this.#half + piece.toString('latin1'); // one letter for each byte, so none is lost
    this.#half = text.endsWith('\r') ? '\r' : '';
    this.#put(text.slice(0, text.length - this.#half.length));
  }

  #put(text: string): void {
    const lines = text.replaceAll('\r\n', '\n');
    for (const { end, hash } of this.#hashes) hash.update(lines.replaceAll('\n', end), 'latin1');
  }

  /** The fingerprint with each of them. */
  end(): string[] {
    this.#put(this.#half);
    return this.#hashes.map(({ hash }) => hash.digest('hex'));
  }
}

/** Reads a file piece by piece, since a video can be bigger than what fits into memory. It can rest after each, and says how many bytes it had. */
export function* reading(file: string, onPiece?: (bytes: number) => void): Steps<Found> {
  const from = openSync(file, 'r');
  try {
    const hash = createHash('sha256');
    const piece = Buffer.alloc(PIECE);
    let lines: Lines | undefined = new Lines();
    for (let first = true; ; first = false) {
      const own = piece.subarray(0, readSync(from, piece));
      if (own.length === 0) break;
      const pointer = first ? pointerIn(own) : undefined;
      if (pointer) return { sha256: pointer.sha256, lineEndings: [], toDownload: pointer.bytes };
      if (first && own.subarray(0, START).includes(0)) lines = undefined;
      lines?.add(own);
      hash.update(own);
      onPiece?.(own.length);
      yield;
    }
    return { sha256: hash.digest('hex'), lineEndings: lines?.end() ?? [] };
  } finally {
    closeSync(from);
  }
}
export const contentOf = (...from: Parameters<typeof reading>): Found => atOnce(reading(...from));
