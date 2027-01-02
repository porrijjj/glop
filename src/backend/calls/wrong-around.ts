/** What is wrong with the extensions on this computer that none of their own files says. */
import type { Installed } from '#backend/cache/from.ts';
import { sameNames, wrongCalculations, wrongInSections, wrongKinds, wrongOpens } from '#backend/cache/wrong-names.ts';
import { wrongFiles } from '#backend/extensions/file-types.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { propertiesOf } from '#backend/storage/single.ts';

/**
 * Gives it for each by its ID, one sentence each. `own` are those that come with Glopper, `installed` is all there is,
 * and `project` the one somebody is in.
 */
export async function wrongAround(
  home: string,
  own: readonly InstalledExtension[],
  { installed, project }: { readonly installed: Installed; readonly project: string | undefined },
) {
  const files = wrongFiles(home, own);
  const properties = project === undefined ? [] : await propertiesOf(project);
  const names = [
    ...wrongInSections(installed),
    ...wrongKinds(installed),
    ...wrongOpens(installed),
    ...wrongCalculations(installed),
    ...sameNames(installed, properties),
  ];
  return (id: string): string[] => [
    ...(files.get(id) ?? []),
    ...names.filter(([extension]) => extension === id).map(([, why]) => why),
  ];
}
