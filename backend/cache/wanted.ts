/** Which extensions a project needs, and whether they are here. */
import type { InstalledExtension } from '#backend/files/extension.ts';
import type { Project } from '#backend/files/formats.ts';
import { isOlder } from '#backend/files/version.ts';

export type { InstalledExtension };
export type Wanted = Project['extensions'][number];

/** Of an extension that something names while the project doesn't even need it. */
export const notHere = (id: string): string =>
  `This project does not have the extension ${id}. Install it with glop install`;

/** What to type. Only an address that belongs to the project is the same for everybody. */
const howToGet = (id: string, from: string | undefined) =>
  from === undefined
    ? 'This project has no address for it. Ask for its folder or address and run glop install with that'
    : `Run glop install ${id} in this project to get it from ${from}`;

/** Why nobody here can use an extension of the project. None for one that is fine. */
function whyNot({ id, version, from }: Wanted, found: InstalledExtension | undefined): string | undefined {
  if (!found) return `The extension ${id} isn't installed. ${howToGet(id, from)}`;
  const { name, why, version: own } = found;
  if (why !== undefined || own === undefined) return why;
  return isOlder(own, version)
    ? `${name} ${own} is too old for this project, which needs ${version}. ${howToGet(id, from)}`
    : undefined;
}

/** An extension that the project needs. `why` says why nobody here can use it. */
export interface WantedHere extends Wanted {
  readonly found: InstalledExtension | undefined;
  readonly why: string | undefined;
}

/** In the order of the project, so that it is the same on every computer. */
export const wantedOf = (all: readonly Wanted[], installed: readonly InstalledExtension[]): WantedHere[] =>
  all.map((one) => {
    const found = installed.find(({ id }) => id === one.id);
    return { ...one, found, why: whyNot(one, found) };
  });
