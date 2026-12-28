/** IDs that never change, the names of files and folders that end in one, and the fingerprint of what is in a file. */
import { createHash, randomInt } from 'node:crypto';
import { closeSync, openSync, readSync } from 'node:fs';
import { idAtEnd, inWords } from '#calls/shapes/record-link.ts';

const LETTERS = '23456789bcdfghjkmnpqrstvwxz'; // nothing that looks like something else, and no vowels, so no ID is a word
const LENGTH = 10;

export const ID = new RegExp(`^[${LETTERS}]{${LENGTH}}$`, 'u');

export const newId = (): string =>
  Array.from({ length: LENGTH }, () => LETTERS.charAt(randomInt(LETTERS.length))).join('');

/** The ID that these words always give, for what has to be the same file whoever makes it. */
export function idFor(...words: readonly string[]): string {
  let rest = BigInt(`0x${createHash('sha256').update(JSON.stringify(words)).digest('hex')}`);
  const base = BigInt(LETTERS.length);
  return Array.from({ length: LENGTH }, () => {
    const letter = LETTERS.charAt(Number(rest % base));
    rest /= base;
    return letter;
  }).join('');
}

/** What a file or folder is called: a few words for people, and the ID. The words mean nothing and stay when the name changes. */
export function called(name: string, id: string): string {
  const words = inWords(name);
  return words ? `${words}-${id}` : id;
}

/** The ID at the end of such a name, also when it is that of the last folder in a place. */
export const idIn = (place: string): string | undefined => idAtEnd(place.slice(place.lastIndexOf('/') + 1));

const PIECE = 1 << 20;

/** The same as long as nobody changes the file. It is read piece by piece, since a video can be bigger than what fits into memory. */
export function fingerprint(place: string): string {
  const hash = createHash('sha256');
  const piece = Buffer.alloc(PIECE);
  const file = openSync(place, 'r');
  try {
    for (let read = readSync(file, piece); read > 0; read = readSync(file, piece)) hash.update(piece.subarray(0, read));
  } finally {
    closeSync(file);
  }
  return hash.digest('hex');
}
