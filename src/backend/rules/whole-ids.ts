/** The IDs of what an extension brings, as everything outside that extension writes them, such as `flags/banner`. */
import { allCalled } from './names.ts';

export const isWhole = (id: string): boolean => id.includes('/');
export const wholeId = (extension: string, id: string): string => `${extension}/${id}`;

/** The ID of its extension. */
export const extensionOf = (whole: string): string => whole.slice(0, Math.max(whole.indexOf('/'), 0));

/** What its extension calls it. */
export const ownId = (whole: string): string => whole.slice(whole.indexOf('/') + 1);

/** The same as words, for where nobody knows what its extension says about it. */
export const inWords = (whole: string): string => ownId(whole).replaceAll('-', ' ');

/**
 * All that somebody can mean by this among what extensions bring, each with its whole ID and its name: the one with exactly
 * this ID, or those that their extensions call it, or that have this name.
 */
export function allBrought<Of extends { readonly id: string; readonly name: string }>(
  all: readonly Of[],
  text: string,
): Of[] {
  const exact = all.filter(({ id }) => id === text);
  if (exact.length > 0) return exact;
  return allCalled(
    all.map((one) => ({ id: ownId(one.id), name: one.name, one })),
    text,
  ).map(({ one }) => one);
}
