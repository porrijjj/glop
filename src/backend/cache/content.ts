/** What is in a file that a record lists. */
import { createHash } from 'node:crypto';
import { pointerIn } from '#backend/files/pointer.ts';
import type { Found } from '#backend/rules/disk.ts';
import { Lines } from './line-ends.ts';

/** Git takes a file without a zero up to here for text. */
const START = 8000;

/** What the cache knows of a file, with its words when somebody wanted those. A file that isn't text has none. */
export interface Inside extends Found {
  readonly text?: string;
}

/** Takes a file piece by piece, since a video can be bigger than what fits into memory. Only what somebody wants to read `isText`. */
export class Content {
  readonly #pieces: Buffer[] | undefined;
  readonly #hash = createHash('sha256');
  #lines: Lines | undefined = new Lines();
  #isFirst = true;
  #pointer: Found | undefined;

  constructor(isText = false) {
    this.#pieces = isText ? [] : undefined;
  }

  add(piece: Buffer): void {
    if (this.#isFirst) this.#begin(piece);
    this.#isFirst = false;
    this.#lines?.add(piece);
    this.#pieces?.push(piece);
    this.#hash.update(piece);
  }

  #begin(piece: Buffer): void {
    const pointer = pointerIn(piece);
    if (pointer) this.#pointer = { sha256: pointer.sha256, lineEndings: [], toDownload: pointer.bytes };
    if (piece.subarray(0, START).includes(0)) this.#lines = undefined;
  }

  /** What there is to know once all of it was added. */
  end(): Inside {
    const found = this.#pointer ?? { sha256: this.#hash.digest('hex'), lineEndings: this.#lines?.end() ?? [] };
    if (!this.#pieces) return found;
    return { ...found, text: this.#pointer || !this.#lines ? '' : Buffer.concat(this.#pieces).toString() };
  }
}
