/** What the page changes about the extensions of this computer and of a project. */
import { takeSkills } from '#backend/extensions/skills.ts';
import type { Does } from '#backend/calls/does.ts';
import type { Here } from '#backend/calls/here.ts';
import { findExtensions } from '#backend/calls/installed.ts';
import { need } from '#backend/calls/need.ts';
import { leave, remove } from '#backend/calls/taking-out.ts';
import { Refused } from '#backend/calls/refusal.ts';
import { completing } from '#backend/calls/from-repo.ts';
import { installListed, update } from '#backend/calls/trusted.ts';
import { ownIn, usableOn } from '#backend/calls/with-needed.ts';

async function add(here: Here, project: string, id: string): Promise<void> {
  const extension = findExtensions(here.home)().find((one) => one.id === id);
  if (!extension) throw new Refused(`Extension ${id} is not installed`);
  // Something that it needs can be missing, and the rest of why nobody can use it is said below
  const isWaiting =
    extension.why === undefined && here.installed.extensions.some((one) => one.id === id && one.why !== undefined);
  if (isWaiting) await completing(here, extension, project);
  await need(here, project, usableOn(here, id), { isAdded: true });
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
    here.outside.inLine(async () => {
      await remove(here.home, ownIn(here), id);
      takeSkills(here.home);
      return {};
    }),
};
