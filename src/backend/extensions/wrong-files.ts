import { inOrder } from '#backend/files/entries.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { wrongWith } from '#backend/files/file-type.ts';
import { ownersOf, sayTaken, takenFrom } from './endings.ts';
import { findExtensions } from './installed.ts';
import { missingIn } from './missing.ts';
import { linkTypesIn, typesIn } from './with-code.ts';
import { withNeeds } from './with-needs.ts';

/** What is wrong with the files of each extension, by its ID and one sentence each. This runs the code of their file types and link types. */
export function wrongFiles(home: string, own: readonly InstalledExtension[]): ReadonlyMap<string, readonly string[]> {
  const ours = new Set(own.map(({ folder }) => folder));
  const all = withNeeds()(inOrder(own, findExtensions(home)())); // a tool can be for a type of another one
  const owners = ownersOf(all);
  return new Map(
    all.map((extension) => {
      const types = typesIn(extension, ours.has(extension.folder)).flatMap((one) => wrongWith(one));
      const links = linkTypesIn(extension).flatMap((one) => wrongWith(one, 'Link type'));
      const taken = takenFrom(extension, owners).map(sayTaken);
      return [extension.id, [...new Set([...missingIn(home, extension), ...types, ...links, ...taken])]];
    }),
  );
}
