/** Gets one extension for somebody in a terminal, after all that it needs. */
import { allOrNone, installFrom, installZip } from '#backend/extensions/installing.ts';
import { refuseAnother, refuseOwn, refuseTaken, replacing } from '#backend/extensions/replacing.ts';
import { sourceOf, type World } from '#backend/extensions/source.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import type { New, Wanted } from '#backend/files/needs.ts';
import { isOlder } from '#backend/files/version.ts';
import type { Here } from './here.ts';
import { refuseMoved } from './need.ts';
import { Refused } from './refusal.ts';
import { type Getting, gettingNeeds, type Way } from './with-needed.ts';

export interface Installing {
  readonly extension: InstalledExtension;
  /** Why its tools can't run yet. */
  readonly why: string | undefined;
  /** The folder it is used from, when somebody works on it there. */
  readonly folder: string | undefined;
  /** The address that always gives this very version. */
  readonly from: string | undefined;
}
export interface Around extends World {
  /** The folder that somebody is in. */
  readonly folder: string;
  /** The extensions that come with Glopper. */
  readonly own: readonly InstalledExtension[];
}
/** What somebody asks for. */
export interface Asked {
  /** The project that somebody is in, with what it needs. */
  readonly project: string | undefined;
  readonly needs: readonly Wanted[];
  /** The address, the folder or the ID that they typed. */
  readonly said: string;
  /** Whether it can take the place of another, for every project on this computer. */
  readonly replaces: boolean;
  /** Gathers each one that is installed because another one needs it. */
  readonly also: Installing[];
}
/** The only one that it may be, and what asks for it. Without `by`, that is the project. */
interface Only {
  readonly id: string;
  readonly version: string;
  readonly by?: string;
}
interface Options {
  readonly only?: Only;
  /** Refuses it when what comes after it couldn't be done. */
  readonly tries?: (one: New) => Promise<void>;
  readonly way?: Way;
}

const gettingFor = (here: Here, asked: Asked, world: Around): Getting => ({
  addressIn: (id) => asked.needs.find((one) => one.id === id)?.from,
  trustsProject: true,
  get: async ({ address, ...only }, way) => {
    asked.also.push(await getFrom(here, address, { ...asked, said: address, replaces: false }, world, { only, way }));
  },
});

/** Installs what one that is here already still needs. */
export const completeHere = (here: Here, extension: InstalledExtension, asked: Asked, world: Around) =>
  allOrNone(here.home, asked.also, () => gettingNeeds(here, extension, gettingFor(here, asked, world)));

/** When it is refused, nothing that it needs stays either. */
export const getFrom = (...all: Parameters<typeof getting>): Promise<Installing> =>
  allOrNone(all[0].home, all[2].also, () => getting(...all));

/** Says what it is before anything of it is written. */
async function getting(
  here: Here,
  address: string,
  asked: Asked,
  world: Around,
  { only, tries, way = [] }: Options = {},
): Promise<Installing> {
  const { home } = here;
  const { project, needs, said, replaces } = asked;
  const check = async (extension: InstalledExtension, place: string, from?: string) => {
    const { id } = extension;
    refuseOwn(world.own, id);
    refuseMoved(needs, id, place);
    await refuseTaken(home, world.own, extension);
    if (!replaces) await refuseAnother(home, { extension, place }, { project, command: replacing(said) });
    await tries?.({ extension, from });
    return gettingNeeds(here, extension, gettingFor(here, asked, world), way);
  };
  const source = await sourceOf(address, world.folder, world);
  if ('folder' in source) {
    const linked = { check: (one: InstalledExtension, place: string) => check(one, place), anew: replaces };
    return { ...(await installFrom(home, source.folder, world, linked)), from: undefined };
  }
  const from = source.isElsewhere ? source.from : undefined;
  const done = await installZip(home, source, world, async (extension) => {
    const { id, name, version = '' } = extension;
    if (only && id !== only.id) throw new Refused(`${source.from} contains extension ${id}, expected ${only.id}`);
    if (only && isOlder(version, only.version))
      throw new Refused(
        `${source.from} only has ${name} ${version}, and ${only.by ?? 'this project'} needs ${only.version} or newer`,
      );
    const others = await check(extension, source.from, from);
    world.tell(`Installing ${name} ${version}. Extensions run with full access on this computer`);
    return others;
  });
  return { ...done, folder: undefined, from };
}
