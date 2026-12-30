/** What adds to Glopper on this computer, once it is installed. */
import { extensionsIn, finding } from '#backend/extensions/file-types.ts';
import { findExtensions, placesOn } from '#backend/extensions/installed.ts';
import { uninstall } from '#backend/extensions/installing.ts';
import { refuseOwn } from '#backend/extensions/replacing.ts';
import { runTool } from '#backend/extensions/running.ts';
import { takeSkills, writeSkills } from '#backend/extensions/skills.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { aboutOf } from '#backend/storage/single.ts';
import { Refused } from './refusal.ts';

export { guide } from './guide.ts';
export { extensionsIn, findExtensions, finding, placesOn, runTool, takeSkills, writeSkills };

/** The IDs of the extensions that the project in this folder uses. */
export const usedIn = async (project: string): Promise<readonly string[]> => (await aboutOf(project)).extensions;

/** An extension on this computer by its ID. */
function calledOn(home: string, id: string): InstalledExtension {
  const all = findExtensions(home)();
  const extension = all.find((one) => one.id === id);
  if (extension) return extension;
  const names = all.map((one) => one.id).join(', ');
  throw new Refused(`Extension ${id} is not installed${names === '' ? '' : `. Installed: ${names}`}`);
}

/** The projects that need it go on needing it, since it is still installed on the computers of others. */
export async function remove(home: string, own: readonly InstalledExtension[], id: string) {
  refuseOwn(own, id);
  const extension = calledOn(home, id);
  return { extension, kept: (await uninstall(home, id))?.kept };
}
