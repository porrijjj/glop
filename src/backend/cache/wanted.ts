/** Which extensions a project needs, and whether they are here. */
import type { InstalledExtension } from '#backend/files/extension.ts';
import type { Project } from '#backend/files/formats.ts';
import { isOlder } from '#backend/files/version.ts';
import { wayOut } from '#backend/rules/way-out.ts';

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
export const NO_ADDRESS = `This project doesn’t include a download link for this extension. ${wayOut.ask}`;

/** Only an address that belongs to the project is the same for everybody. */
const notInstalled = (id: string, from?: string) =>
  from === undefined
    ? `Extension ${id} isn’t installed, and this project doesn’t include a download link for it. ${wayOut.ask}`
    : `Extension ${id} isn’t installed. ${wayOut.install}`;

/** Why nobody here can use an extension of the project. None for one that is fine. */
function whyNot(
  { id, version, from }: Wanted,
  found: InstalledExtension | undefined,
  whyUnknown: string | undefined,
): string | undefined {
  if (!found) return whyUnknown ?? notInstalled(id, from);
  const { name, why, version: own, origin } = found;
  if (why !== undefined || own === undefined) return why;
  if (!isOlder(own, version)) return undefined;
  const needs = `This project needs ${name} ${version}, but`;
  if (origin === 'Glopper') return `${needs} Glopper comes with ${own}. ${wayOut.updateGlopper}`;
  return from === undefined
    ? `${needs} you have ${own}, and there is no download link for it. ${wayOut.askForNewer}`
    : `${needs} you have ${own}. ${origin === 'GitHub' ? wayOut.update : wayOut.askWhoGave(name)}`;
}

/** Why nobody can use an extension that something names while the project doesn't need it. */
export const notNeeded = (id: string, { extensions, whyUnknown }: AllInstalled): string =>
  extensions.some((one) => one.id === id)
    ? `Extension ${id} isn’t added to this project yet. ${wayOut.add}`
    : (whyUnknown ?? notInstalled(id));

/** What to type for one that a project is missing, wherever it is. */
export const howToFix = (id: string, isHere: boolean, from: string | undefined): string =>
  isHere
    ? `Run glopper install ${id} to add it`
    : from === undefined
      ? notInstalled(id)
      : `Run glopper install ${id} in this project to get it from ${from}`;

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
