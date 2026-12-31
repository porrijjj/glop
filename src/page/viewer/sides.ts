/** Two files that are compared. */
import type { File } from '#calls/shapes/files.ts';

/** What a file can be compared with: the one in its place in other records, whatever is in that. */
export interface Alike {
  /** The name of its own record. */
  readonly own: string;
  readonly others: readonly { readonly id: string; readonly name: string; readonly file: File }[];
}

export type Files = readonly [File] | readonly [File, File];
export const sayFiles = (files: Files) => files.map(({ name }) => name).join(' vs ');

/** Alone, or with the one somebody chose. Two often share a name, so there each goes by that of its record. */
export function filesOf(file: File, alike: Alike | undefined, against: string | undefined): Files {
  const other = alike?.others.find(({ id }) => id === against);
  if (!alike || !other) return [file];
  return [
    { ...file, name: alike.own },
    { ...other.file, name: other.name },
  ];
}

/** Every way to compare, in the order of the choice. The first is the only one for two files that can't be seen as one. */
export const ways = [
  { id: 'beside', name: 'Side by side' },
  { id: 'split', name: 'Split' },
  { id: 'overlay', name: 'Overlay' },
] as const;
export type Way = (typeof ways)[number]['id'];
export const wayOf = (id: string | undefined): Way => ways.find((way) => way.id === id)?.id ?? 'beside';
