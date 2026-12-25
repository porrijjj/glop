/** What adds to glop on this computer, once it is installed. */
import { guideOf, ownGuide } from '#backend/extensions/guides.ts';
import { findExtensions, placesOn } from '#backend/extensions/installed.ts';
import { uninstall } from '#backend/extensions/installing.ts';
import { runTool } from '#backend/extensions/running.ts';
import { writeSkills } from '#backend/extensions/skills.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { Refused } from './refusal.ts';

export { findExtensions, placesOn, runTool, writeSkills };

/** An extension on this computer by its ID. */
function calledOn(home: string, id: string): InstalledExtension {
  const all = findExtensions(home)();
  const extension = all.find((one) => one.id === id);
  if (extension) return extension;
  const names = all.map((one) => one.id).join(', ');
  throw new Refused(`${id} isn't installed${names === '' ? '' : `. Use ${names}`}`);
}

/** What an agent has to read. Without an ID it is about glop, whose own guides are in `folder`. */
export const guide = (home: string, folder: string, id: string | undefined): string =>
  id === undefined ? ownGuide(folder, findExtensions(home)()) : guideOf(calledOn(home, id));

/** The projects that need it go on needing it, since it is still installed on the computers of others. */
export function remove(home: string, id: string) {
  const extension = calledOn(home, id);
  return { extension, kept: uninstall(home, id)?.kept };
}
