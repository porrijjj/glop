/** Installs what adds to glop on this computer, and says what there is. Nothing else ever installs or starts anything of it. */
import { findExtensions, installFrom, uninstall } from '#backend/extensions/installed.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import * as formats from '#backend/files/formats.ts';
import { PROJECT } from '#backend/files/places.ts';
import type { Here } from './here.ts';
import { Refused } from './refusal.ts';

export { findExtensions };

export interface Installing {
  readonly extension: InstalledExtension;
  /** Whether the project needs it from now on, and didn't before. */
  readonly isNew: boolean;
}

/** Everybody who works on the project then needs it too. */
async function need(here: Here, project: string, { id, version }: InstalledExtension): Promise<boolean> {
  let isNew = false;
  await here.change(project, (_, all) => {
    all.edit(formats.project, PROJECT, (now) => {
      isNew = version !== undefined && now.extensions.every((one) => one.id !== id);
      return isNew && version !== undefined ? { ...now, extensions: [...now.extensions, { id, version }] } : now;
    });
    return () => {};
  });
  return isNew;
}

/** `project` is the one somebody is in. */
export async function install(here: Here, project: string | undefined, folder: string): Promise<Installing> {
  const extension = installFrom(here.home, folder);
  return { extension, isNew: project !== undefined && (await need(here, project, extension)) };
}

/** The projects that need it go on needing it, since it is still installed on the computers of others. */
export function remove(home: string, id: string): InstalledExtension {
  const all = findExtensions(home)();
  const found = all.find((one) => one.id === id);
  if (!found || !uninstall(home, id)) {
    const names = all.map((one) => one.id).join(', ');
    throw new Refused(`${id} isn't installed${names === '' ? '' : `. Use ${names}`}`);
  }
  return found;
}
