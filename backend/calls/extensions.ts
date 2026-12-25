/** Installs what adds to glop on this computer, and says what there is. Nothing else ever installs or starts anything of it. */
import { findExtensions, placesOn } from '#backend/extensions/installed.ts';
import { installFrom, installZip, uninstall } from '#backend/extensions/installing.ts';
import { runTool } from '#backend/extensions/running.ts';
import { sourceOf, type World } from '#backend/extensions/source.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import * as formats from '#backend/files/formats.ts';
import { PROJECT } from '#backend/files/places.ts';
import { isOlder } from '#backend/files/version.ts';
import type { Here } from './here.ts';
import { Refused } from './refusal.ts';

export { findExtensions, placesOn, runTool };

interface Installing {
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
async function need(here: Here, project: string, installing: Installing): Promise<boolean> {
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

/** Says what it is before anything of it is written. `wanted` is the only one it may be. */
async function get(home: string, said: string, world: Around, wanted?: Wanted): Promise<Installing> {
  const source = await sourceOf(said, world.folder, world);
  if ('folder' in source)
    return { ...(await installFrom(home, source.folder, world)), folder: source.folder, from: undefined };
  const done = await installZip(home, source, world, ({ id, name, version = '' }) => {
    if (wanted && id !== wanted.id) throw new Refused(`${source.from} has the extension ${id}, and not ${wanted.id}`);
    if (wanted && isOlder(version, wanted.version))
      throw new Refused(`${source.from} has ${name} ${version}, and this project needs ${wanted.version}`);
    world.tell(`Installing ${name} ${version}. Its tools are programs, and can do whatever you can do`);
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
async function getNeeded(here: Here, project: string, wanted: readonly Wanted[], world: Around): Promise<Installed> {
  const without = await here.ask(project, ({ setup }) => setup.without);
  const missing = wanted.filter(({ id }) => without.has(id));
  const installed: Installed['installed'][number][] = [];
  for (const one of missing)
    if (one.from !== undefined) installed.push({ ...(await get(here.home, one.from, world, one)), isNew: false });
  return {
    installed,
    known: wanted.filter(({ id }) => !without.has(id)).map(({ id }) => id),
    missing: missing.filter(({ from }) => from === undefined).map(({ id }) => without.get(id) ?? id),
  };
}

/**
 * Installs what somebody named by its address or its folder, and the project they are in needs it from then on. An ID stands
 * for one that the project needs already, and nothing for all of those.
 */
export async function install(here: Here, project: string | undefined, said: string | undefined, world: Around) {
  const needed = project === undefined ? [] : await here.ask(project, ({ setup }) => setup.extensions);
  const wanted = said === undefined ? needed : needed.filter(({ id }) => id === said);
  if (project !== undefined && wanted.length > 0) return getNeeded(here, project, wanted, world);
  if (said === undefined)
    throw new Refused(
      `${project === undefined ? 'There is no project around here' : 'This project needs no extension yet'}, so name the folder or the address of one`,
    );
  const installing = await get(here.home, said, world);
  const isNew = project !== undefined && (await need(here, project, installing));
  return { installed: [{ ...installing, isNew }], known: [], missing: [] };
}

/** The projects that need it go on needing it, since it is still installed on the computers of others. */
export function remove(home: string, id: string) {
  const all = findExtensions(home)();
  const extension = all.find((one) => one.id === id);
  const gone = extension && uninstall(home, id);
  if (!gone) {
    const names = all.map((one) => one.id).join(', ');
    throw new Refused(`${id} isn't installed${names === '' ? '' : `. Use ${names}`}`);
  }
  return { extension, kept: gone.kept };
}
