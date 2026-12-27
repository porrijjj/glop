/** What adds to Glopper on this computer, once it is installed. */
import { firstGuide, guideOf, ownGuide } from '#backend/extensions/guides.ts';
import { extensionsIn, finding } from '#backend/extensions/file-types.ts';
import { findExtensions, placesOn, triedExtensions } from '#backend/extensions/installed.ts';
import { uninstall } from '#backend/extensions/installing.ts';
import { refuseOwn } from '#backend/extensions/replacing.ts';
import { runTool } from '#backend/extensions/running.ts';
import { takeSkill, writeSkills } from '#backend/extensions/skills.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { firstFor } from './agent.ts';
import { Refused } from './refusal.ts';

/** The IDs of the extensions that a project uses. */
export { extensionsIn as usedIn } from '#backend/files/in-any.ts';
export { extensionsIn, findExtensions, finding, placesOn, runTool, takeSkill, writeSkills };

/** An extension on this computer by its ID. */
function calledOn(home: string, id: string): InstalledExtension {
  const all = findExtensions(home)();
  const extension = all.find((one) => one.id === id);
  if (extension) return extension;
  const names = all.map((one) => one.id).join(', ');
  throw new Refused(`Extension ${id} is not installed${names === '' ? '' : `. Installed: ${names}`}`);
}

function guideCalled(home: string, folder: string, name: string | undefined): string {
  if (name !== undefined) return ownGuide(folder, name) ?? guideOf(calledOn(home, name));
  const { extensions, why } = triedExtensions(home);
  return firstGuide(folder, extensions, why);
}

interface Reader {
  /** The folder of the project they are in. */
  readonly project: string | undefined;
  /** Whom they work as. */
  readonly by: string | undefined;
}

/**
 * What an agent has to read, after what it should follow. Without a name it is where to start, and the guides of Glopper
 * itself are in `folder`.
 */
export function guide(home: string, folder: string, name: string | undefined, { project, by }: Reader): string {
  const first = project === undefined || by === undefined ? undefined : firstFor(project, by, home);
  return [...(first === undefined ? [] : [first, '---']), guideCalled(home, folder, name)].join('\n\n');
}

/** The projects that need it go on needing it, since it is still installed on the computers of others. */
export function remove(home: string, own: readonly InstalledExtension[], id: string) {
  refuseOwn(own, id);
  const extension = calledOn(home, id);
  return { extension, kept: uninstall(home, id)?.kept };
}
