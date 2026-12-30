/** Installs what adds to Glopper on this computer, as somebody names it in a terminal. What the page can install is in `trusted.ts`. */
import { findExtensions, placesOn } from '#backend/extensions/installed.ts';
import { installFrom, installZip } from '#backend/extensions/installing.ts';
import { refuseAnother, refuseOwn, refuseTaken, replacing } from '#backend/extensions/replacing.ts';
import { sourceOf, type World } from '#backend/extensions/source.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { type New, type Wanted } from '#backend/files/needs.ts';
import { isOlder } from '#backend/files/version.ts';
import type { Here } from './here.ts';
import { need, needNew, needsNow, refuseMoved, refuseUnsaved } from './need.ts';
import { Refused, typedIn } from './refusal.ts';

export interface Installing {
  readonly extension: InstalledExtension;
  /** Why its tools can't run yet. */
  readonly why: string | undefined;
  /** The folder it is used from, when somebody works on it there. */
  readonly folder: string | undefined;
  /** The address that always gives this very version. */
  readonly from: string | undefined;
}
interface Around extends World {
  /** The folder that somebody is in. */
  readonly folder: string;
  /** The extensions that come with Glopper. */
  readonly own: readonly InstalledExtension[];
}
interface Asked {
  /** The address or the folder, or an ID that the project needs. None for all that it needs. */
  readonly said: string | undefined;
  /** Whether it can take the place of another, for every project on this computer. */
  readonly replaces: boolean;
}

/** The project that somebody is in, with what it needs. */
interface InProject {
  readonly project: string | undefined;
  readonly needs: readonly Wanted[];
}

/** Gives what refuses one that would take the place of another. `said` is what to type to get it anyway. */
function guard({ home }: Here, { project, needs }: InProject, { said = '', replaces }: Asked, { own }: Around) {
  const check = async (extension: InstalledExtension, place: string) => {
    const { id } = extension;
    refuseOwn(own, id);
    refuseMoved(needs, id, place);
    await refuseTaken(home, own, extension);
    if (!replaces) await refuseAnother(home, { extension, place }, { project, command: replacing(said) });
  };
  return { check, anew: replaces };
}

/** Says what it is before anything of it is written. `wanted` is the only one it may be. */
async function get(
  home: string,
  said: string,
  world: Around,
  { check, anew }: ReturnType<typeof guard>,
  { wanted, tries }: { readonly wanted?: Wanted; readonly tries?: (one: New) => Promise<void> } = {},
): Promise<Installing> {
  const source = await sourceOf(said, world.folder, world);
  if ('folder' in source)
    return {
      ...(await installFrom(home, source.folder, world, {
        check: async (extension, place) => {
          await check(extension, place);
          await tries?.({ extension, from: undefined });
        },
        anew,
      })),
      from: undefined,
    };
  const from = source.isElsewhere ? source.from : undefined;
  const done = await installZip(home, source, world, async (extension) => {
    const { id, name, version = '' } = extension;
    if (wanted && id !== wanted.id) throw new Refused(`${source.from} contains extension ${id}, expected ${wanted.id}`);
    if (wanted && isOlder(version, wanted.version))
      throw new Refused(`${source.from} provides ${name} ${version}, but this project requires ${wanted.version}`);
    await check(extension, source.from);
    await tries?.({ extension, from });
    world.tell(`Installing ${name} ${version}. Extensions run with full access on this computer`);
  });
  return { ...done, folder: undefined, from };
}

/** `isOther` says that somebody has the one of another repo. */
interface Needed extends Wanted {
  readonly isOther: boolean;
}

interface Installed {
  readonly installed: readonly (Installing & {
    /** Whether the project needs something else from now on. */
    readonly isNew: boolean;
  })[];
  /** What was here already. */
  readonly known: readonly string[];
  /** Why something could not be installed, one sentence each. */
  readonly missing: readonly string[];
}

/** Installs what is missing or too old for the project, or with `replaces` also what is from another repo, from the addresses it has. That changes nothing in it. */
async function getNeeded(
  here: Here,
  project: string,
  { wanted, replaces }: { readonly wanted: readonly Needed[]; readonly replaces: boolean },
  world: Around,
): Promise<Installed> {
  const without = await here.ask(project, ({ setup }) => setup.without);
  const lacks = ({ id, isOther }: Needed) => without.has(id) || (replaces && isOther);
  const installed: Installed['installed'][number][] = [];
  const missing: string[] = [];
  for (const one of wanted.filter(lacks))
    try {
      if (one.from === undefined) throw new Refused(without.get(one.id) ?? one.id);
      const asked = guard(here, { project, needs: wanted }, { said: one.id, replaces }, world);
      installed.push({ ...(await get(here.home, one.from, world, asked, { wanted: one })), isNew: false });
    } catch (error) {
      const why = typedIn(error);
      if (why === undefined) throw error;
      missing.push(why); // and the next one can still be installed
    }
  return { installed, known: wanted.filter((one) => !lacks(one)).map(({ id }) => id), missing };
}

/** One that is on this computer already, as it is. */
export function knownAs(home: string, id: string | undefined): Installing | undefined {
  const extension = findExtensions(home)().find((one) => one.id === id);
  if (!extension) return undefined;
  if (extension.why !== undefined) throw new Refused(extension.why, undefined, { isFinal: true });
  const place = placesOn(home).get(extension.id);
  return {
    extension,
    why: undefined,
    folder: place === extension.folder ? place : undefined,
    from: place?.startsWith('https:') === true ? place : undefined,
  };
}

/**
 * Installs what somebody named by its address or its folder, and the project they are in needs it from then on. An ID stands
 * for one that the project needs already or that is on this computer, and nothing for all that the project needs.
 */
export async function install(here: Here, project: string | undefined, asked: Asked, world: Around) {
  const { said, replaces } = asked;
  refuseOwn(world.own, said);
  const needs = project === undefined ? [] : await needsNow(here, project);
  const needed = project === undefined ? [] : await here.ask(project, ({ setup }) => setup.extensions);
  const wanted = said === undefined ? needed : needed.filter(({ id }) => id === said);
  if (project !== undefined && wanted.length > 0) return getNeeded(here, project, { wanted, replaces }, world);
  if (said === undefined)
    throw new Refused(
      `${project === undefined ? 'No Glopper project found here' : 'This project does not list any extensions yet'}. Pass a folder, ZIP file, or URL to install`,
    );
  const known = knownAs(here.home, said);
  const adding = { isAdded: true };
  const tries = async (one: New) => {
    if (project !== undefined) await refuseUnsaved(here, project, one, adding);
  };
  const installing =
    known ?? (await get(here.home, said, world, guard(here, { project, needs }, asked, world), { tries }));
  const isNew = project !== undefined && (await (known ? need : needNew)(here, project, installing, adding));
  return { installed: [{ ...installing, isNew }], known: [], missing: [] };
}
