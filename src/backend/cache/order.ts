/** The order of names and values, the same on every computer. */

/** Signs come before digits, and digits before letters. */
const SIGNS = Array.from({ length: 0x7f - 0x20 }, (_, i) => String.fromCodePoint(0x20 + i))
  .filter((sign) => !/[0-9a-z]/iu.test(sign))
  .toSorted(new Intl.Collator('en').compare);
const PLACES = new Map(SIGNS.map((sign, i) => [sign, String.fromCodePoint(i + 1)]));

/** A number, so that 9 comes before 10: how many digits it has stands before them. */
const counted = (digits: string) => {
  const own = digits.replace(/^0+(?=.)/u, '');
  return `0${String.fromCodePoint(0x20 + own.length)}${own}`;
};

/**
 * A text that puts names in the order people expect when texts are compared character by character, as SQLite does:
 * whatever their capital letters and accents are, and with the numbers in them by their size.
 */
export const sortKey = (name: string): string =>
  name
    .normalize('NFKD')
    .replaceAll(/\p{M}/gu, '')
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}]/gu, (sign) => PLACES.get(sign) ?? sign)
    .replaceAll(/[0-9]+/gu, counted);

/**
 * Orders what already stands in the order of names. `rankOf` gives each a whole number from 0, and whatever has none comes
 * last, whichever way round. Those of the same rank stay in the order of their names.
 */
export function ordered(items: readonly number[], rankOf: (n: number) => number | undefined, down: boolean): number[] {
  const ranks = items.map((n) => rankOf(n));
  const last = ranks.reduce<number>((most, rank) => Math.max(most, rank ?? 0), 0) + 1;
  const size = items.length;
  // One number for rank and place together, since numbers are sorted many times faster than anything compared by a function
  const places = Float64Array.from(ranks, (rank, i) => {
    if (rank === undefined) return last * size + i;
    return (down ? last - 1 - rank : rank) * size + i;
  }).toSorted();
  return Array.from(places, (place) => items[place % size] ?? 0);
}

/** The place of each value among all: numbers by size, texts as names. Those that read the same have one place. */
export function ranked(values: readonly (string | number)[]): number[] {
  const keys = values.map((value) => (typeof value === 'number' ? value : sortKey(value)));
  const inOrder = keys.every((key) => typeof key === 'number')
    ? Float64Array.from(keys).toSorted()
    : keys.toSorted(byKey);
  const places = new Map<string | number, number>();
  for (const key of inOrder) if (!places.has(key)) places.set(key, places.size);
  return keys.map((key) => places.get(key) ?? 0);
}

/** Compares texts character by character, as SQLite does. */
export const byKey = (a: string | number, b: string | number) => (a === b ? 0 : a < b ? -1 : 1);

/** Whether both are the same values in the same order. */
export const isSame = <Of>(one: readonly Of[], other: readonly Of[]): boolean =>
  one.length === other.length && one.every((value, at) => value === other[at]);
