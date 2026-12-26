/** What Git is doing in a project, and how its checkouts belong together. */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { spawnSync } from './starting.ts';

interface Checkout {
  /** Its top folder. */
  readonly root: string;
  /** Where Git keeps what it knows about it. */
  readonly git: string;
}

/** On Windows. Only looking at a project from somebody else must not reach another computer. */
const isAcrossNetwork = (place: string) => place.startsWith('\\\\');

/** The checkout that a folder is in. One that isn't the first of its repo has only a file there that says where. */
function checkoutAround(folder: string): Checkout | undefined {
  const place = join(folder, '.git');
  const found = statSync(place, { throwIfNoEntry: false });
  if (found?.isDirectory() === true) return { root: folder, git: place };
  if (found) {
    const said = readFileSync(place, 'utf8').replace(/^gitdir:/u, '');
    const git = resolve(folder, said.trim());
    return { root: folder, git: isAcrossNetwork(git) && !isAcrossNetwork(folder) ? place : git };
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

/** What a repo can say itself, and Git would then start a program or open a file anywhere, only because somebody looks. */
const QUIET = ['--no-pager', '-c', 'core.fsmonitor=false', '-c', 'core.excludesFile='];

/** Whether Git leaves a folder out, so that no other checkout has the same one. */
const isIgnored = (folder: string, { root }: Checkout) =>
  spawnSync('git', [...QUIET, `--work-tree=${root}`, '-C', folder, 'check-ignore', '-q', '.'], {
    windowsHide: true,
    env: { ...process.env, GIT_ALLOW_PROTOCOL: 'none', GIT_NO_LAZY_FETCH: '1' },
  }).status === 0;

/** The same folder in the first checkout of its repo. None when it is in that one already. */
export function inMainCopy(folder: string): string | undefined {
  const found = checkoutAround(folder);
  if (!found) return undefined;
  const worktrees = dirname(found.git);
  const shared = join(found.git, 'commondir');
  if (basename(worktrees) !== 'worktrees' || !existsSync(shared)) return undefined;
  // Git writes nothing else there, and would follow it to any other place
  if (resolve(found.git, readFileSync(shared, 'utf8').trim()) !== dirname(worktrees)) return undefined;
  const main = dirname(dirname(worktrees));
  const same = join(main, relative(found.root, folder));
  return !statSync(same, { throwIfNoEntry: false }) || isIgnored(folder, found) ? undefined : same;
}
