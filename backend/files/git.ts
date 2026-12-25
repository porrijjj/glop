/** What Git is doing in a project, and how its checkouts belong together. */
import { spawnSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

interface Checkout {
  /** Its top folder. */
  readonly root: string;
  /** Where Git keeps what it knows about it. */
  readonly git: string;
}

/** The checkout that a folder is in. One that isn't the first of its repo has only a file there that says where. */
function checkoutAround(folder: string): Checkout | undefined {
  const place = join(folder, '.git');
  const found = statSync(place, { throwIfNoEntry: false });
  if (found?.isDirectory() === true) return { root: folder, git: place };
  if (found) {
    const said = readFileSync(place, 'utf8').replace(/^gitdir:/u, '');
    return { root: folder, git: resolve(folder, said.trim()) };
  }
  const above = dirname(folder);
  return above === folder ? undefined : checkoutAround(above);
}

/** Git mostly needs a moment. When it takes this long, it may have crashed. */
export const PATIENCE = 10_000;

/** Git holds this file while it works. One that crashed leaves it there, so an old one says nothing. */
export function isGitAtWork(root: string): boolean {
  const git = checkoutAround(root)?.git;
  const lock = git === undefined ? git : statSync(join(git, 'index.lock'), { throwIfNoEntry: false });
  return lock !== undefined && Date.now() - lock.mtimeMs < PATIENCE;
}

/** The same folder outside of any submodule, since that is the work of another project which this one only uses. */
export function outsideSubmodules(folder: string): string {
  const found = checkoutAround(folder);
  if (!found || !/[\\/]modules[\\/]/u.test(found.git)) return folder;
  return outsideSubmodules(dirname(found.root));
}

/** Whether Git leaves a folder out, so that no other checkout has the same one. */
const isIgnored = (folder: string) =>
  spawnSync('git', ['-C', folder, 'check-ignore', '-q', '.'], { windowsHide: true }).status === 0;

/** The same folder in the first checkout of its repo. None when it is in that one already. */
export function inMainCopy(folder: string): string | undefined {
  const found = checkoutAround(folder);
  if (!found) return undefined;
  const common = join(found.git, 'commondir'); // only a worktree has it
  if (!statSync(common, { throwIfNoEntry: false })) return undefined;
  const main = dirname(resolve(found.git, readFileSync(common, 'utf8').trim()));
  const same = join(main, relative(found.root, folder));
  return !statSync(same, { throwIfNoEntry: false }) || isIgnored(folder) ? undefined : same;
}
