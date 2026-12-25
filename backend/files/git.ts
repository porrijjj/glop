/** Whether Git is changing the files of a project right now. */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

/** Where Git keeps what it knows about a checkout. A second checkout has only a file there that says where. */
function folderOfGit(root: string): string | undefined {
  const place = join(root, '.git');
  const found = statSync(place, { throwIfNoEntry: false });
  if (found?.isDirectory() === true) return place;
  if (found)
    return resolve(
      root,
      readFileSync(place, 'utf8')
        .replace(/^gitdir:/u, '')
        .trim(),
    );
  const above = dirname(root);
  return above === root ? undefined : folderOfGit(above);
}

/** Git holds this file while it works. One that crashed leaves it there, so never wait for it without an end. */
export function isGitAtWork(root: string): boolean {
  const folder = folderOfGit(root);
  return folder !== undefined && existsSync(join(folder, 'index.lock'));
}
