/** Which installed extensions have a newer version in their repo on GitHub. */
import { type Known, list } from '#backend/extensions/installed.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { repoIn } from '#backend/files/repo.ts';
import { isOlder } from '#backend/files/version.ts';
import type { Here } from './here.ts';
import { refusalIn } from './refusal.ts';

/** The newer version of an installed extension, as far as anybody can tell. */
async function newerOf({ outside }: Pick<Here, 'outside'>, { from }: Known, { id, name, version }: InstalledExtension) {
  const repo = repoIn(from);
  if (repo === undefined || version === undefined) return [];
  const newest = await outside.newest(repo);
  // One can say another version than its tag, and is then still the newest
  if (!newest || from?.endsWith(newest.commit) === true || !isOlder(version, newest.version)) return [];
  return [{ id, name, version: newest.version, repo }];
}

/** What can be updated. One that nobody can ask for right now has no update, and says so in `why`. */
export async function updatesFor(here: Pick<Here, 'home' | 'outside'>, extensions: readonly InstalledExtension[]) {
  const all = await Promise.allSettled(
    list.tried(here.home).saved.flatMap((known) => {
      const extension = extensions.find(({ folder }) => folder === known.folder);
      return extension ? [newerOf(here, known, extension)] : [];
    }),
  );
  const why = all.flatMap((one) => (one.status === 'rejected' ? [refusalIn(one.reason) ?? String(one.reason)] : []));
  return { updates: all.flatMap((one) => (one.status === 'fulfilled' ? one.value : [])), why };
}
