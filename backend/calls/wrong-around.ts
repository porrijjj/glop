/** What is wrong with the extensions on this computer that none of their own files says. */
import type { Installed } from '#backend/cache/from.ts';
import { wrongInSections } from '#backend/cache/wrong-names.ts';
import { wrongFiles } from '#backend/extensions/file-types.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';

/** Gives it for each by its ID, one sentence each. `own` are those that come with glop, and `installed` is all there is. */
export function wrongAround(home: string, own: readonly InstalledExtension[], installed: Installed) {
  const files = wrongFiles(home, own);
  const names = wrongInSections(installed);
  return (id: string): string[] => [
    ...(files.get(id) ?? []),
    ...names.filter(([extension]) => extension === id).map(([, why]) => why),
  ];
}
