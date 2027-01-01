/** What a project says about the extensions it needs, and where everybody who works on it gets them. */
import * as formats from '#backend/files/formats.ts';
import { type Adding, isElsewhere, needing, needingAll, type New, type Wanted } from '#backend/files/needs.ts';
import { PROJECT } from '#backend/files/places.ts';
import { changeAt, needsAt } from '#backend/storage/change-at.ts';
import type { Installing } from './get-extension.ts';
import type { Here } from './here.ts';
import { whyNeeded } from './missing.ts';
import { lineUp } from './patience.ts';
import { butHere, Refused } from './refusal.ts';
import { neededWith } from './with-needed.ts';

/** What a project needs, by its own file as it is right now. */
export const needsNow = (here: Here, project: string): Promise<readonly Wanted[]> => needsAt(here.folder(project));

/** Refuses one from another repo than the project has for it, before anything of it is here. */
export function refuseMoved(needs: readonly Wanted[], id: string, place: string): void {
  const known = needs.find((one) => one.id === id);
  if (known?.from !== undefined && isElsewhere(known, place))
    throw new Refused(
      `${whyNeeded(id, known.from)}. To switch to the new repo, run glopper uninstall ${id} --from-project first`,
    );
}

/** Everybody who works on the project then needs the same, with all that this one needs. Gives the IDs of those that are new. */
export async function need(here: Here, project: string, installing: New, adding: Adding): Promise<readonly string[]> {
  let changed: readonly string[] = [];
  const all = { installing, needed: neededWith(here, installing.extension) };
  await here.change(project, (_, change) => {
    change.edit(formats.project, PROJECT, (now) => {
      const then = needingAll(now, all, adding) ?? now;
      changed = then.extensions.filter((one) => !now.extensions.includes(one)).map(({ id }) => id);
      return then;
    });
    return () => {};
  });
  return changed;
}

/**
 * Whether the project needs something else once this one is installed. Refuses when that couldn't be saved, before anything of it
 * is here. It goes by the file alone, so whatever keeps Glopper from looking at the project doesn't matter.
 */
export function refuseUnsaved(here: Here, project: string, installing: New, adding: Adding): Promise<boolean> {
  const root = here.folder(project);
  return lineUp(root, (line) =>
    changeAt(
      root,
      (all) => all.again(formats.project, PROJECT, (now) => needing(now, installing, adding) !== undefined),
      line,
    ),
  );
}

/** The same as `need` for one that was only now installed. Something can still have happened to the project since it was tried. */
export async function needNew(here: Here, project: string, installing: Installing, adding: Adding) {
  try {
    return await need(here, project, installing, adding);
  } catch (error) {
    const { name, version } = installing.extension;
    throw butHere(
      error,
      (why) =>
        `${name} ${version} is installed on this computer, but changes to this project could not be saved. ${why}`,
    );
  }
}
