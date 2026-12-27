/** What the page changes about the extensions of this computer and of a project. */
import { takeSkill } from '#backend/extensions/skills.ts';
import * as formats from '#backend/files/formats.ts';
import { PROJECT } from '#backend/files/places.ts';
import type { Does } from '#backend/calls/does.ts';
import { knownAs, need } from '#backend/calls/extensions.ts';
import type { Here } from '#backend/calls/here.ts';
import { remove } from '#backend/calls/installed.ts';
import { Refused } from '#backend/calls/refusal.ts';
import { ownIn } from '#backend/calls/from-repo.ts';
import { installListed, update } from '#backend/calls/trusted.ts';

async function add(here: Here, project: string, id: string): Promise<void> {
  const known = knownAs(here.home, id);
  if (!known) throw new Refused(`Extension ${id} is not installed`);
  await need(here, project, known);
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

type Own = 'installListed' | 'updateExtension' | 'addExtension' | 'leaveExtension' | 'uninstallExtension';

export const ofExtensions: Pick<Does<'change'>, Own> = {
  installListed,
  updateExtension: update,
  addExtension: async (here, { project, id }) => {
    await add(here, project, id);
    return {};
  },
  leaveExtension: async (here, { project, id }) => {
    await leave(here, project, id);
    return {};
  },
  uninstallExtension: (here, { id }) =>
    here.outside.inLine(() =>
      Promise.try(() => {
        remove(here.home, ownIn(here), id);
        takeSkill(here.home, id);
        return {};
      }),
    ),
};
