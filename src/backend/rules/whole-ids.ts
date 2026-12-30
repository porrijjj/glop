/** The IDs of what an extension brings, as everything outside that extension writes them, such as `flags/banner`. */
import { allCalled } from './names.ts';

export const isWhole = (id: string): boolean => id.includes('/');
export const wholeId = (extension: string, id: string): string => `${extension}/${id}`;
/** The same for one that can be whole already. */
export const wholeIn = (extension: string, id: string): string => (isWhole(id) ? id : wholeId(extension, id));

/** What stands for the project wherever an extension has its ID, so no extension can have this one. */
export const PROJECT = 'project';

/**
 * What stands there for what a project brings itself, such as `project.guides/baking`. No extension can have a dot in its ID,
 * and with one of its own no record is taken for a branch, a user or another record that somebody calls the same.
 */
export const ofProject = (kind: 'guides' | 'validations' | 'tools'): string => `${PROJECT}.${kind}`;
/** What people type for it. They leave out what stands before the ID of something their project brings. */
export const typedId = (whole: string): string => (extensionOf(whole).startsWith(`${PROJECT}.`) ? ownId(whole) : whole);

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
