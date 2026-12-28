/** Which installed extensions have a newer version in their repo on GitHub. */
import { type Known, list } from '#backend/extensions/installed.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { repoIn } from '#backend/files/repo.ts';
import { isOlder } from '#backend/files/version.ts';
import type { Here } from './here.ts';
import { refusalIn } from './refusal.ts';

interface Options {
  /** Asks right now, however short ago that was. */
  readonly again?: boolean;
}

/** The newer version of an installed extension. While nobody can ask for it, the last answer counts, and `why` says so. */
async function newerOf(
  { outside }: Pick<Here, 'outside'>,
  { from }: Known,
  { id, name, version }: InstalledExtension,
  options?: Options,
) {
  const repo = repoIn(from);
  if (repo === undefined || version === undefined) return { newer: [], why: [] };
  const why: string[] = [];
  const newest = await outside.newest(repo, options).catch((error: unknown) => {
    why.push(refusalIn(error) ?? String(error));
    return outside.lastNewest(repo);
  });
  // One can say another version than its tag, and is then still the newest
  if (!newest || from?.endsWith(newest.commit) === true || !isOlder(version, newest.version)) return { newer: [], why };
  return { newer: [{ id, name, version: newest.version, repo }], why };
}

/** What can be updated, and why there can be more. */
export async function updatesFor(
  here: Pick<Here, 'home' | 'outside'>,
  extensions: readonly InstalledExtension[],
  options?: Options,
) {
  const all = await Promise.all(
    list.tried(here.home).saved.flatMap((known) => {
      const extension = extensions.find(({ folder }) => folder === known.folder);
      return extension ? [newerOf(here, known, extension, options)] : [];
    }),
  );
  return { updates: all.flatMap(({ newer }) => newer), why: all.flatMap(({ why }) => why) };
}
