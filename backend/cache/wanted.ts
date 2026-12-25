/** Which extensions a project needs, and whether they are here. */
import type { InstalledExtension } from '#backend/files/extension.ts';
import type { Project } from '#backend/files/formats.ts';
import { isOlder } from '#backend/files/version.ts';

export type { InstalledExtension };
/** What an extension says about its area. */
export type BroughtArea = NonNullable<InstalledExtension['area']>;
type Wanted = Project['extensions'][number];

/** Why nobody here can use an extension of the project. None for one that is fine. */
function whyNot({ id, version, from }: Wanted, found: InstalledExtension | undefined): string | undefined {
  if (!found) return `The extension ${id} isn't installed. Run glop install ${from ?? 'with its address'}`;
  const { name, why, version: own } = found;
  if (why !== undefined || own === undefined) return why;
  return isOlder(own, version)
    ? `${name} ${own} is too old for this project, which needs ${version}. Install a newer one`
    : undefined;
}

/** In the order of the project, so that it is the same on every computer. */
export const wantedOf = (all: readonly Wanted[], installed: readonly InstalledExtension[]) =>
  all.map((one) => {
    const found = installed.find(({ id }) => id === one.id);
    return { id: one.id, found, why: whyNot(one, found) };
  });
