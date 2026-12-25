/** What extensions bring to an extension point of glop, such as its types of files. Each point has a list of these. */
import { byCharacter } from '#backend/rules/lists.ts';
import { isWhole, wholeId } from '#backend/rules/whole-ids.ts';

export interface Entry {
  /** With its extension in front, such as `flags/flag`. One of glop itself has none, such as `image`. */
  readonly id: string;
  /** The ID of the extension that brings it. */
  readonly extension: string;
}

/** Those of glop come first, and then those of others by their ID. When somebody installed one never counts, so the order is the same on every computer. */
export const inOrder = <Of extends { readonly id: string }>(own: readonly Of[], others: readonly Of[]): Of[] => [
  ...own,
  ...others.toSorted((a, b) => byCharacter(a.id, b.id)),
];

/** Two extensions can use one ID for different things, so everything outside of them names both. */
export const entryId = (extension: string, id: string, { isOwn }: { readonly isOwn: boolean }): string =>
  isOwn ? id : wholeId(extension, id);

/** Those that a project has: all of glop, and those of the extensions it `uses`. */
export const entriesFor = <Of extends Entry>(all: readonly Of[], uses: ReadonlySet<string>): Of[] =>
  all.filter(({ id, extension }) => !isWhole(id) || uses.has(extension));
