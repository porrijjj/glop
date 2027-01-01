/** Installs what adds to Glopper on this computer, as somebody names it in a terminal. What the page can install is in `trusted.ts`. */
import { findExtensions, placesOn } from '#backend/extensions/installed.ts';
import { refuseOwn } from '#backend/extensions/replacing.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import type { New, Wanted } from '#backend/files/needs.ts';
import { isOlder } from '#backend/files/version.ts';
import { type Around, type Asked, completeHere, getFrom, type Installing } from './get-extension.ts';
import type { Here } from './here.ts';
import { need, needNew, needsNow, refuseUnsaved } from './need.ts';
import { Refused, typedIn } from './refusal.ts';
import { usableOn } from './with-needed.ts';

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

const onComputer = (here: Here, id: string | undefined) => findExtensions(here.home)().find((one) => one.id === id);

/** One that is on this computer already, as it is. */
function knownAs(here: Here, { id, folder }: InstalledExtension): Installing {
  const { extension, from } = usableOn(here, id);
  const place = placesOn(here.home).get(id);
  return { extension, why: undefined, folder: place === folder ? place : undefined, from };
}

/** All of them with what the project lists from now on, also when only that is new. */
function told(here: Here, all: readonly Installing[], listed: readonly string[]): Installed['installed'] {
  const ids = new Set(all.map(({ extension }) => extension.id));
  const known = listed.filter((id) => !ids.has(id)).flatMap((id) => onComputer(here, id) ?? []);
  return [...known.map((one) => knownAs(here, one)), ...all].map((one) =>
    Object.assign({}, one, { isNew: listed.includes(one.extension.id) }),
  );
}

/**
 * Installs what is missing or too old for the project, or with `replaces` also what is from another repo, from the addresses it
 * has. That changes nothing in it, unless one of them needs another that it doesn't list yet.
 */
async function getNeeded(
  here: Here,
  project: string,
  { wanted, replaces, needs }: Pick<Asked, 'replaces' | 'needs'> & { readonly wanted: readonly Needed[] },
  world: Around,
): Promise<Installed> {
  const without = await here.ask(project, ({ setup }) => setup.without);
  const lacks = ({ id, isOther }: Needed) => without.has(id) || (replaces && isOther);
  const done: Installing[] = [];
  const listed: string[] = [];
  const missing: string[] = [];
  for (const one of wanted.filter(lacks)) {
    const asked: Asked = { project, needs, said: one.id, replaces, also: (its) => done.push(its) };
    try {
      const found = onComputer(here, one.id);
      const isFine = found?.version !== undefined && found.why === undefined && !isOlder(found.version, one.version);
      if (isFine && !(replaces && one.isOther)) {
        await completeHere(here, found, asked, world);
        listed.push(...(await need(here, project, usableOn(here, one.id), { isAdded: false })));
      } else {
        if (one.from === undefined) throw new Refused(without.get(one.id) ?? one.id);
        const installing = await getFrom(here, one.from, asked, world, { only: one });
        done.push(installing);
        listed.push(...(await need(here, project, installing, { isAdded: false })));
      }
    } catch (error) {
      const why = typedIn(error);
      if (why === undefined) throw error;
      missing.push(why); // and the next one can still be installed
    }
  }
  const known = wanted.filter((one) => !lacks(one)).map(({ id }) => id);
  return { installed: told(here, done, listed), known, missing };
}

/**
 * Installs what somebody named by its address or its folder, and the project they are in needs it from then on. An ID stands
 * for one that the project needs already or that is on this computer, and nothing for all that the project needs.
 */
export async function install(
  here: Here,
  project: string | undefined,
  { said, replaces }: { readonly said: string | undefined; readonly replaces: boolean },
  world: Around,
): Promise<Installed> {
  refuseOwn(world.own, said);
  const needs = project === undefined ? [] : await needsNow(here, project);
  const needed = project === undefined ? [] : await here.ask(project, ({ setup }) => setup.extensions);
  const wanted = said === undefined ? needed : needed.filter(({ id }) => id === said);
  if (project !== undefined && wanted.length > 0) return getNeeded(here, project, { wanted, replaces, needs }, world);
  if (said === undefined)
    throw new Refused(
      `${project === undefined ? 'No Glopper project found here' : 'This project does not list any extensions yet'}. Pass a folder, ZIP file, or URL to install`,
    );
  const done: Installing[] = [];
  const asked: Asked = { project, needs, said, replaces, also: (its) => done.push(its) };
  const adding = { isAdded: true };
  const tries = async (one: New) => {
    if (project !== undefined) await refuseUnsaved(here, project, one, adding);
  };
  const found = onComputer(here, said);
  if (found?.why === undefined && found) await completeHere(here, found, asked, world);
  const installing = found ? knownAs(here, found) : await getFrom(here, said, asked, world, { tries });
  const listed = project === undefined ? [] : await (found ? need : needNew)(here, project, installing, adding);
  return { installed: told(here, [...done, installing], listed), known: [], missing: [] };
}
