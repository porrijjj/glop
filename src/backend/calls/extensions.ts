/** Installs what adds to Glopper on this computer, as somebody names it in a terminal. What the page can install is in `trusted.ts`. */
import { findExtensions, placesOn } from '#backend/extensions/installed.ts';
import { installFrom, installZip } from '#backend/extensions/installing.ts';
import { refuseAnother, refuseOwn, refuseTaken, replacing } from '#backend/extensions/replacing.ts';
import { sourceOf, type World } from '#backend/extensions/source.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import * as formats from '#backend/files/formats.ts';
import { PROJECT } from '#backend/files/places.ts';
import { isOlder } from '#backend/files/version.ts';
import type { Here } from './here.ts';
import { refusalIn, Refused } from './refusal.ts';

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
type Wanted = formats.Project['extensions'][number];

/** What the project needs from now on, when that is something else than before. */
function newlyNeeded(before: Wanted | undefined, { extension, from }: Installing): Wanted | undefined {
  const { id, version } = extension;
  if (version === undefined || (before && isOlder(version, before.version))) return undefined;
  if (before && (from === undefined || from === before.from)) return undefined;
  return { id, version, ...(from !== undefined && { from }) };
}

/** Everybody who works on the project then needs the same. Gives whether that is new. */
export async function need(here: Here, project: string, installing: Installing): Promise<boolean> {
  let isNew = false;
  await here.change(project, (_, all) => {
    all.edit(formats.project, PROJECT, (now) => {
      const at = now.extensions.findIndex(({ id }) => id === installing.extension.id);
      const needed = newlyNeeded(now.extensions[at], installing);
      isNew = needed !== undefined;
      if (!needed) return now;
      const { extensions } = now;
      return { ...now, extensions: at < 0 ? [...extensions, needed] : extensions.with(at, needed) };
    });
    return () => {};
  });
  return isNew;
}

/** Gives what refuses one that would take the place of another. `said` is what to type to get it anyway. */
function guard({ home }: Here, project: string | undefined, { said = '', replaces }: Asked, { own }: Around) {
  const check = (extension: InstalledExtension, place: string) => {
    refuseOwn(own, extension.id);
    refuseTaken(home, own, extension);
    if (!replaces) refuseAnother(home, { extension, place }, { project, command: replacing(said) });
  };
  return { check, anew: replaces };
}

/** Says what it is before anything of it is written. `wanted` is the only one it may be. */
async function get(
  home: string,
  said: string,
  world: Around,
  { check, anew }: ReturnType<typeof guard>,
  wanted?: Wanted,
): Promise<Installing> {
  const source = await sourceOf(said, world.folder, world);
  if ('folder' in source)
    return { ...(await installFrom(home, source.folder, world, { check, anew })), from: undefined };
  const done = await installZip(home, source, world, (extension) => {
    const { id, name, version = '' } = extension;
    if (wanted && id !== wanted.id) throw new Refused(`${source.from} contains extension ${id}, expected ${wanted.id}`);
    if (wanted && isOlder(version, wanted.version))
      throw new Refused(`${source.from} provides ${name} ${version}, but this project requires ${wanted.version}`);
    check(extension, source.from);
    world.tell(`Installing ${name} ${version}. Extensions run with full access on this computer`);
  });
  return { ...done, folder: undefined, from: source.isElsewhere ? source.from : undefined };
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

/** Installs what is missing or too old for the project, from the addresses it has. That changes nothing in it. */
async function getNeeded(
  here: Here,
  project: string,
  { wanted, replaces }: { readonly wanted: readonly Wanted[]; readonly replaces: boolean },
  world: Around,
): Promise<Installed> {
  const without = await here.ask(project, ({ setup }) => setup.without);
  const installed: Installed['installed'][number][] = [];
  const missing: string[] = [];
  for (const one of wanted.filter(({ id }) => without.has(id)))
    try {
      if (one.from === undefined) throw new Refused(without.get(one.id) ?? one.id);
      const asked = guard(here, project, { said: one.id, replaces }, world);
      installed.push({ ...(await get(here.home, one.from, world, asked, one)), isNew: false });
    } catch (error) {
      const why = refusalIn(error);
      if (why === undefined) throw error;
      missing.push(why); // and the next one can still be installed
    }
  return { installed, known: wanted.filter(({ id }) => !without.has(id)).map(({ id }) => id), missing };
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
  const needed = project === undefined ? [] : await here.ask(project, ({ setup }) => setup.extensions);
  const wanted = said === undefined ? needed : needed.filter(({ id }) => id === said);
  if (project !== undefined && wanted.length > 0) return getNeeded(here, project, { wanted, replaces }, world);
  if (said === undefined)
    throw new Refused(
      `${project === undefined ? 'No Glopper project found here' : 'This project does not list any extensions yet'}. Pass a folder, ZIP file, or URL to install`,
    );
  const installing =
    knownAs(here.home, said) ?? (await get(here.home, said, world, guard(here, project, asked, world)));
  const isNew = project !== undefined && (await need(here, project, installing));
  return { installed: [{ ...installing, isNew }], known: [], missing: [] };
}
