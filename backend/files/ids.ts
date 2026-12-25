/** IDs that never change, the names of files and folders that end in one, and the fingerprint of what is in a file. */
import { createHash, randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';

const LETTERS = '23456789bcdfghjkmnpqrstvwxz'; // nothing that looks like something else, and no vowels, so no ID is a word
const LENGTH = 10;
const LONGEST_NAME = 40;

export const ID = new RegExp(`^[${LETTERS}]{${LENGTH}}$`, 'u');

export const newId = (): string =>
  Array.from({ length: LENGTH }, () => LETTERS.charAt(randomInt(LETTERS.length))).join('');

/** The ID that these words always give. Only for a conversion, which has to make the same files when it runs again. */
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
  const words = name
    .normalize('NFKD')
    .toLowerCase()
    .replaceAll(/\p{M}/gu, '')
    .replaceAll(/[^a-z0-9]+/gu, '-')
    .slice(0, LONGEST_NAME)
    .replaceAll(/^-+|-+$/gu, '');
  return words ? `${words}-${id}` : id;
}

/** The ID at the end of such a name, also when it is that of the last folder in a place. */
export function idIn(place: string): string | undefined {
  const name = place.slice(place.lastIndexOf('/') + 1);
  const id = name.slice(-LENGTH);
  const before = name.at(-LENGTH - 1);
  return ID.test(id) && (before === undefined || before === '-') ? id : undefined;
}

/** The same as long as nobody changes the file. */
export const fingerprint = (file: string): string => createHash('sha256').update(readFileSync(file)).digest('hex');
