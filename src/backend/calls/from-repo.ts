/** Installs the newest version of an extension from its repo on GitHub. */
import { allOrNone, installZip } from '#backend/extensions/installing.ts';
import { refuseOwn, refuseTaken } from '#backend/extensions/replacing.ts';
import { sourceOf, type World } from '#backend/extensions/source.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { isOlder } from '#backend/files/version.ts';
import type { Here } from './here.ts';
import { needNew, needsNow, refuseUnsaved } from './need.ts';
import { Refused } from './refusal.ts';
import { type Getting, gettingNeeds, ownIn, type Way } from './with-needed.ts';

interface Wanted {
  readonly repo: string;
  readonly id: string;
  /** The open one. */
  readonly project: string | undefined;
  /** Whether that needs it from then on, also when it didn't before. */
  readonly isAdded: boolean;
}

type Check = (one: InstalledExtension, from: string) => Promise<void> | void;
/** What was installed because something else needs it. */
type Also = { readonly extension: InstalledExtension }[];

/** What an extension of this project gets what it needs with. Only an address that a library lists or that it is from already counts. */
async function gettingFor(here: Here, world: World, project: string | undefined, also: Also): Promise<Getting> {
  const needs = project === undefined ? [] : await needsNow(here, project);
  return {
    addressIn: (id) => needs.find((one) => one.id === id)?.from,
    trustsProject: false,
    get: async ({ address: repo, id, version: atLeast, by }, way) => {
      const check: Check = ({ name, version = '' }) => {
        if (isOlder(version, atLeast))
          throw new Refused(`${repo} only has ${name} ${version}, and ${by} needs ${atLeast} or newer.`, undefined, {
            isFinal: true,
          });
      };
      const { extension } = await newest(here, world, { repo, id, project, way, also }, check);
      also.push({ extension });
    },
  };
}

type One = Omit<Wanted, 'isAdded'> & { readonly way: Way; readonly also: Also };

/** Installs the newest version from its repo, after all that it needs. */
async function newest(here: Here, world: World, { repo, id, project, way, also }: One, check: Check) {
  const source = await sourceOf(repo, here.home, world);
  if ('folder' in source) throw new Refused(`${repo} is not a valid GitHub repo URL`);
  const { from } = source;
  const { extension, why } = await installZip(here.home, source, world, async (one) => {
    if (one.id !== id)
      throw new Refused(`${repo} contains extension ${one.id} instead of ${id}, so it wasn’t installed.`, undefined, {
        isFinal: true,
      });
    const own = ownIn(here);
    refuseOwn(own, id);
    await refuseTaken(here.home, own, one, { project: project === undefined ? undefined : here.folder(project) });
    await check(one, from);
    return gettingNeeds(here, one, await gettingFor(here, world, project, also), way);
  });
  return { extension, why, folder: undefined, from };
}

/** The newest version from its repo, when `check` lets it in and the project can say that it needs it. */
export const fromRepo = (here: Here, { repo, id, project, isAdded }: Wanted, check: Check) =>
  here.outside.inLine(async (world) => {
    const also: Also = [];
    let isNeeded = false;
    const installing = await allOrNone(here.home, also, () =>
      newest(here, world, { repo, id, project, way: [], also }, async (extension, from) => {
        await check(extension, from);
        if (project !== undefined) isNeeded = await refuseUnsaved(here, project, { extension, from }, { isAdded });
      }),
    );
    if (project !== undefined && isNeeded) await needNew(here, project, installing, { isAdded });
    return { ...installing, also: also.map((one) => one.extension.name) };
  });

/** Installs what one that is here already still needs. */
export const completing = (here: Here, extension: InstalledExtension, project: string) =>
  here.outside.inLine(async (world) => {
    const also: Also = [];
    const getting = await gettingFor(here, world, project, also);
    await allOrNone(here.home, also, () => gettingNeeds(here, extension, getting));
  });

export const shown = ({ extension: { name, version }, why, also }: Awaited<ReturnType<typeof fromRepo>>) => ({
  name,
  version: version ?? '',
  ...(why !== undefined && { why }),
  ...(also.length > 0 && { also }),
});
