/** Tells whether Git is at work in a project. */
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { checkoutAround } from '#backend/files/git.ts';

/** Git mostly needs a moment. When it takes this long, it may have crashed. */
const LONGEST = 10_000;

/** Git holds this file while it works. One that crashed leaves it there, so an old one says nothing. */
export function isGitAtWork(root: string): boolean {
  const git = checkoutAround(root)?.git;
  const lock = git === undefined ? git : statSync(join(git, 'index.lock'), { throwIfNoEntry: false });
  return lock !== undefined && Date.now() - lock.mtimeMs < LONGEST;
}
