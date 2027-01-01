/** Gets all that an extension needs, and all that those need, before the extension itself is installed. */
import { findExtensions, list, placesOn } from '#backend/extensions/installed.ts';
import { whyLacking, whyLoop } from '#backend/extensions/with-needs.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import type { Need } from '#backend/files/extension-needs.ts';
import { chosenIn, isInEvery, type New, type NewNeed } from '#backend/files/needs.ts';
import { isFromElsewhere } from '#backend/files/repo.ts';
import type { Here } from './here.ts';
import { librariesFor } from './libraries.ts';
import { whyNeeded } from './missing.ts';
import { Refused } from './refusal.ts';

type Extension = InstalledExtension;

/** Those that come with Glopper. */
export function ownIn({ home, installed }: Here): readonly Extension[] {
  const folders = new Set(list.tried(home).saved.map(({ folder }) => folder));
  return installed.extensions.filter(({ folder }) => !folders.has(folder));
}

/** Of those, the ones that a project has to list like any other. */
export const chosenHere = (here: Here): readonly Extension[] => chosenIn(ownIn(here));

/** One on this computer that a project can list, as it says itself. */
export const onComputer = (here: Here, id: string | undefined): Extension | undefined =>
  [...chosenHere(here), ...findExtensions(here.home)()].find((one) => one.id === id);

/** Those that wait for this one, the first one first. */
export type Way = readonly Extension[];

/** One to get, with where it is and what needs it. */
interface ToGet extends Need {
  readonly address: string;
  readonly by: string;
}

export interface Getting {
  /** The address that the open project has for an extension. */
  readonly addressIn: (id: string) => string | undefined;
  /** Whether that is enough to get it from there. A click only installs what a library lists. */
  readonly trustsProject: boolean;
  readonly get: (one: ToGet, way: Way) => Promise<void>;
}

/** Where to get the one that is missing or too old: where it is from, or else what a trusted library lists. */
async function addressOf(here: Here, lacking: string, need: Need, found: Extension | undefined, getting: Getting) {
  if (found) {
    if (typeof found.origin === 'object') return found.origin.repo;
    throw new Refused(lacking);
  }
  const own = getting.addressIn(need.id);
  if (own !== undefined && getting.trustsProject) return own;
  const all = await librariesFor(here, true);
  const repos = all.flatMap((one) => ('why' in one ? [] : one.extensions.filter(({ id }) => id === need.id)));
  const fitting = repos.find(({ repo }) => own === undefined || !isFromElsewhere(own, repo));
  if (fitting) return fitting.repo;
  const unread = all.flatMap((one) => ('why' in one ? one.why : []));
  throw new Refused(own !== undefined && repos.length > 0 ? whyNeeded(need.id, own) : [lacking, ...unread]);
}

/** Gives those that it needs, once each of them is here. Refuses it when one can't be. */
export async function gettingNeeds(
  here: Here,
  extension: Extension,
  getting: Getting,
  way: Way = [],
): Promise<readonly Extension[]> {
  const path = [...way, extension];
  for (const need of extension.needs) {
    const again = path.findIndex(({ id }) => id === need.id);
    if (again >= 0) throw new Refused(whyLoop(path.slice(again)), undefined, { isFinal: true });
    // As it says itself, since what that one needs can come now as well
    const found = [...ownIn(here), ...findExtensions(here.home)()].find(({ id }) => id === need.id);
    const lacking = whyLacking(extension, need, found);
    if (found && lacking === undefined) await gettingNeeds(here, found, getting, path);
    else {
      const address = await addressOf(here, lacking ?? '', need, found, getting);
      await getting.get({ ...need, address, by: extension.name }, path);
    }
  }
  const all = here.installed.extensions;
  return extension.needs.map((need) => {
    const found = all.find(({ id }) => id === need.id);
    const why = whyLacking(extension, need, found);
    if (!found || why !== undefined) throw new Refused(why ?? need.id);
    return found;
  });
}

/** The address that always gives the version that is here. None for one that somebody works on. */
function addressOn(home: string, id: string): string | undefined {
  const place = placesOn(home).get(id);
  return place?.startsWith('https:') === true ? place : undefined;
}

/** One that is on this computer already, as a project that gets it says it. */
export function usableOn(here: Here, id: string): New & { readonly extension: Extension } {
  const extension = here.installed.extensions.find((one) => one.id === id);
  if (!extension) throw new Refused(`Extension ${id} is not installed`);
  if (extension.why !== undefined) throw new Refused(extension.why, undefined, { isFinal: true });
  return { extension, from: addressOn(here.home, id) };
}

/** What a project lists together with this extension, each before whatever needs it. */
export function neededWith(here: Here, { id: own }: Pick<Extension, 'id'>): NewNeed[] {
  const all = new Map(here.installed.extensions.map((one) => [one.id, one]));
  const seen = new Set<string>();
  const neededBy = (by: string): NewNeed[] => {
    if (seen.has(by)) return [];
    seen.add(by);
    return (all.get(by)?.needs ?? []).flatMap(({ id, version: atLeast }) => {
      const extension = all.get(id);
      if (!extension || isInEvery(extension)) return [];
      return neededBy(id).concat({ extension, from: addressOn(here.home, id), atLeast });
    });
  };
  return neededBy(own);
}
