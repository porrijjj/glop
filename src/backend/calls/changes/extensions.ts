/** What the page changes about the extensions of this computer and of a project. */
import { takeSkill } from '#backend/extensions/skills.ts';
import type { Does } from '#backend/calls/does.ts';
import { knownAs } from '#backend/calls/extensions.ts';
import type { Here } from '#backend/calls/here.ts';
import { remove } from '#backend/calls/installed.ts';
import { leave, need } from '#backend/calls/need.ts';
import { Refused } from '#backend/calls/refusal.ts';
import { ownIn } from '#backend/calls/from-repo.ts';
import { installListed, update } from '#backend/calls/trusted.ts';

async function add(here: Here, project: string, id: string): Promise<void> {
  const known = knownAs(here.home, id);
  if (!known) throw new Refused(`Extension ${id} is not installed`);
  await need(here, project, known, { isAdded: true });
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
