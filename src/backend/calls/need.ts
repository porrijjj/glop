/** What a project says about the extensions it needs, and where everybody who works on it gets them. */
import * as formats from '#backend/files/formats.ts';
import { PROJECT } from '#backend/files/places.ts';
import { isFromElsewhere, repoIn } from '#backend/files/repo.ts';
import { isOlder } from '#backend/files/version.ts';
import { within } from '#backend/rules/sentence.ts';
import { address } from '#calls/shapes/address.ts';
import type { Installing } from './extensions.ts';
import type { Here } from './here.ts';
import { whyNeeded } from './missing.ts';
import { isFinal, refusalIn, Refused, typedIn } from './refusal.ts';

export type Wanted = formats.Project['extensions'][number];

/** Whether the project gets it from somewhere else than this repo. Nothing here ever sends everybody else to another one. */
function isElsewhere(before: Wanted | undefined, from: string | undefined): boolean {
  const repo = repoIn(from);
  return repo !== undefined && isFromElsewhere(before?.from, repo);
}

/** Refuses one from another repo than the project has for it, before anything of it is here. */
export function refuseMoved(needs: readonly Wanted[], id: string, place: string): void {
  const known = needs.find((one) => one.id === id);
  if (known?.from !== undefined && isElsewhere(known, place))
    throw new Refused(
      `${whyNeeded(id, known.from)}. To switch to the new repo, run glopper uninstall ${id} --from-project first`,
    );
}

/** What the project needs from now on, when that is something else than before. */
function newlyNeeded(before: Wanted | undefined, { extension, from }: Installing): Wanted | undefined {
  const { id, version } = extension;
  if (version === undefined || (before && isOlder(version, before.version))) return undefined;
  if (isElsewhere(before, from)) return undefined;
  if (before && (from === undefined || from === before.from)) return undefined;
  return { id, version, ...(from !== undefined && { from }) };
}

/** The same without an address that is none, so a right one can take its place. */
function usable(one: Wanted | undefined): Wanted | undefined {
  if (one?.from === undefined || address.safeParse(one.from).success) return one;
  return { id: one.id, version: one.version };
}

/** Whether the project needs a newer one of this repo from then on. */
export const isNeededFrom = (repo: string, one: Wanted | undefined): boolean =>
  one !== undefined && !isFromElsewhere(usable(one)?.from, repo);

/** Everybody who works on the project then needs the same. Gives whether that is new. */
export async function need(here: Here, project: string, installing: Installing): Promise<boolean> {
  let isNew = false;
  await here.change(project, (_, all) => {
    all.edit(formats.project, PROJECT, (now) => {
      const at = now.extensions.findIndex(({ id }) => id === installing.extension.id);
      const needed = newlyNeeded(usable(now.extensions[at]), installing);
      isNew = needed !== undefined;
      if (!needed) return now;
      const { extensions } = now;
      return { ...now, extensions: at < 0 ? [...extensions, needed] : extensions.with(at, needed) };
    });
    return () => {};
  });
  return isNew;
}

/** From then on the project does without it. Its assets stay, and are there again once it needs the extension again. */
export async function leave(here: Here, project: string, id: string): Promise<void> {
  await here.change(project, (_, all) => {
    all.edit(formats.project, PROJECT, (now) => {
      const extensions = now.extensions.filter((one) => one.id !== id);
      if (extensions.length === now.extensions.length)
        throw new Refused(`Extension ${id} is not added to this project`);
      return { ...now, extensions };
    });
    return () => {};
  });
}

/** Refuses when the project can't be saved, before anything is installed that it then needs. */
export async function refuseUnsaved(here: Here, project: string): Promise<void> {
  await here.change(project, (_, all) => {
    all.again(formats.project, PROJECT);
    return () => {};
  });
}

/** The same as `need` for one that was only now installed. Something can still have happened to the project since it was tried. */
export async function needNew(here: Here, project: string, installing: Installing): Promise<boolean> {
  try {
    return await need(here, project, installing);
  } catch (error) {
    const [page, typed] = [refusalIn(error), typedIn(error)];
    if (page === undefined || typed === undefined) throw error;
    const { name, version } = installing.extension;
    const saying = (why: string) =>
      `${name} ${version} is installed on this computer, but changes to this project could not be saved. ${why}`;
    throw new Refused(within({ page, typed }, saying), undefined, { cause: error, isFinal: isFinal(error) });
  }
}
