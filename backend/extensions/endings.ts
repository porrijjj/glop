/** Finds file endings that more than one extension brings. The first of them has such files. */
import type { InstalledExtension } from '#backend/files/extension.ts';

type Owners = ReadonlyMap<string, InstalledExtension>;

/** Which of these extensions has each ending. They are in the order that counts. */
export function ownersOf(all: readonly InstalledExtension[]): Owners {
  const owners = new Map<string, InstalledExtension>();
  for (const extension of all)
    for (const { endings } of extension.fileTypes)
      for (const ending of Object.keys(endings)) if (!owners.has(ending)) owners.set(ending, extension);
  return owners;
}

interface Taken {
  /** The ID of the type that doesn't get them. */
  readonly type: string;
  readonly ending: string;
  /** The extension that has them already. */
  readonly by: InstalledExtension;
}

/** Those that an extension brings and another one has. */
export const takenFrom = ({ id, fileTypes }: InstalledExtension, owners: Owners): Taken[] =>
  fileTypes.flatMap((type) =>
    Object.keys(type.endings).flatMap((ending) => {
      const by = owners.get(ending);
      return by && by.id !== id ? [{ type: type.id, ending, by }] : [];
    }),
  );

/** One sentence for each. Both can be on this computer for projects that need only one of them. */
export const sayTaken = ({ type, ending, by }: Taken): string =>
  `File type ${type} will not be used for ${ending} files in projects that also use ${by.name} (${by.id}), which already handles them`;
