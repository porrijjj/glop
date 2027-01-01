import { inOrder } from '#backend/files/entries.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { wrongWith } from '#backend/files/file-type.ts';
import { ownersOf, sayTaken, takenFrom } from './endings.ts';
import { findExtensions } from './installed.ts';
import { missingIn } from './missing.ts';
import { typesIn } from './with-code.ts';

/** What is wrong with the files of each extension, by its ID and one sentence each. This runs the code of their file types. */
export function wrongFiles(home: string, own: readonly InstalledExtension[]): ReadonlyMap<string, readonly string[]> {
  const all = inOrder(own, findExtensions(home)());
  const owners = ownersOf(all);
  return new Map(
    all.map((extension) => {
      const types = typesIn(extension, own.includes(extension)).flatMap(wrongWith);
      const taken = takenFrom(extension, owners).map(sayTaken);
      return [extension.id, [...new Set([...missingIn(home, extension), ...types, ...taken])]];
    }),
  );
}
