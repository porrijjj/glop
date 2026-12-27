/** Installs the newest version of an extension from its repo on GitHub. */
import { list } from '#backend/extensions/installed.ts';
import { installZip } from '#backend/extensions/installing.ts';
import { refuseOwn, refuseTaken } from '#backend/extensions/replacing.ts';
import { writeSkills } from '#backend/extensions/skills.ts';
import { sourceOf } from '#backend/extensions/source.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import type { Here } from './here.ts';
import { Refused } from './refusal.ts';

/** Those that come with Glopper. */
export function ownIn({ home, installed }: Here): readonly InstalledExtension[] {
  const folders = new Set(list.tried(home).saved.map(({ folder }) => folder));
  return installed.extensions.filter(({ folder }) => !folders.has(folder));
}

/** The newest version from its repo, when `check` lets it in. `project` is the open one. */
export const fromRepo = (
  here: Here,
  { repo, id, project }: { readonly repo: string; readonly id: string; readonly project: string | undefined },
  check: (one: InstalledExtension, from: string) => void,
) =>
  here.outside.inLine(async (world) => {
    const source = await sourceOf(repo, here.home, world);
    if ('folder' in source) throw new Refused(`${repo} is not a valid GitHub repo URL`);
    const { from } = source;
    const { extension, why } = await installZip(here.home, source, world, (one) => {
      if (one.id !== id)
        throw new Refused(`${repo} contains extension ${one.id} instead of ${id}, so it wasn’t installed.`, undefined, {
          isFinal: true,
        });
      const own = ownIn(here);
      refuseOwn(own, id);
      refuseTaken(here.home, own, one, { project: project === undefined ? undefined : here.folder(project) });
      check(one, from);
    });
    writeSkills(here.home);
    return { extension, why, folder: undefined, from };
  });

export const shown = ({ extension: { name, version }, why }: Awaited<ReturnType<typeof fromRepo>>) => ({
  name,
  version: version ?? '',
  ...(why !== undefined && { why }),
});
