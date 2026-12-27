/** Which extensions a project needs, and whether they are here. */
import type { InstalledExtension } from '#backend/files/extension.ts';
import type { Project } from '#backend/files/formats.ts';
import { isOlder } from '#backend/files/version.ts';

export type Wanted = Project['extensions'][number];

export interface AllInstalled {
  /** Those that come with Glopper too, which a project can also list. */
  readonly extensions: readonly InstalledExtension[];
  /**
   * Why nobody can tell what somebody installed. Then only those that come with Glopper are here, and everything else
   * works.
   */
  readonly whyUnknown?: string;
}

/** Why nobody can get one. */
export const NO_ADDRESS = 'No download URL is recorded in this project. Ask for its folder or URL';

/** What to type. Only an address that belongs to the project is the same for everybody. */
const howToGet = (id: string, from: string | undefined) =>
  from === undefined
    ? `${NO_ADDRESS} and run glopper install with it`
    : `Run glopper install ${id} in this project to get it from ${from}`;

const notInstalled = (id: string, from?: string) => `Extension ${id} is not installed. ${howToGet(id, from)}`;

/** Why nobody here can use an extension of the project. None for one that is fine. */
function whyNot(
  { id, version, from }: Wanted,
  found: InstalledExtension | undefined,
  whyUnknown: string | undefined,
): string | undefined {
  if (!found) return whyUnknown ?? notInstalled(id, from);
  const { name, why, version: own } = found;
  if (why !== undefined || own === undefined) return why;
  return isOlder(own, version)
    ? `${name} ${own} is older than required (${version}). ${howToGet(id, from)}`
    : undefined;
}

/** What to type for one that is on this computer already. */
const howToAdd = (id: string) => `Run glopper install ${id} to add it`;

/** Why nobody can use an extension that something names while the project doesn't need it. */
export const notNeeded = (id: string, { extensions, whyUnknown }: AllInstalled): string =>
  extensions.some((one) => one.id === id)
    ? `This project does not use extension ${id}. ${howToAdd(id)}`
    : (whyUnknown ?? notInstalled(id));

/** What to type for one that a project is missing, wherever it is. */
export const howToFix = (id: string, isHere: boolean, from: string | undefined): string =>
  isHere ? howToAdd(id) : notInstalled(id, from);

/** An extension that the project needs. `why` says why nobody here can use it. */
export interface WantedHere extends Wanted {
  readonly found: InstalledExtension | undefined;
  readonly why: string | undefined;
}

/** In the order of the project, so that it is the same on every computer. */
export const wantedOf = (all: readonly Wanted[], { extensions, whyUnknown }: AllInstalled): WantedHere[] =>
  all.map((one) => {
    const found = extensions.find(({ id }) => id === one.id);
    return { ...one, found, why: whyNot(one, found, whyUnknown) };
  });
