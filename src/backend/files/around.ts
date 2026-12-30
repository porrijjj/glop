import { statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { inMainCopy, outsideSubmodules } from './git.ts';
import { PROJECT } from './places.ts';
import { asked } from './shut.ts';
import { wordedAt } from './write.ts';

/** Whether a folder of this computer has a project in it. */
export const isProject = (folder: string): boolean =>
  wordedAt(folder, () => statSync(join(folder, PROJECT), { throwIfNoEntry: false })) !== undefined;

export type Found = 'there' | 'missing' | 'closed';

/** The same for a list of projects, where one that nobody can open right now must not hide the others. */
export function foundIn(folder: string): Found {
  const found = asked(() => statSync(join(folder, PROJECT)));
  if (typeof found === 'string') return 'closed';
  return found ? 'there' : 'missing';
}

/** The folder of the project that somebody is in, in whatever checkout that is. */
function nearest(folder: string): string | undefined {
  if (isProject(folder)) return folder;
  const above = dirname(folder);
  return above === folder ? undefined : nearest(above);
}

/** The same project in the main copy. None when it is in that already. */
function inMain(project: string): string | undefined {
  const main = inMainCopy(project);
  return main !== undefined && isProject(main) ? main : undefined;
}

/**
 * The project that a folder is in. From a worktree it is the same project in the main copy, so whatever somebody does there
 * shows at once for everybody.
 */
export function projectAround(folder: string): string | undefined {
  const here = nearest(outsideSubmodules(folder));
  return here === undefined ? undefined : (inMain(here) ?? here);
}

/** The folder of this project in the worktree that a folder is in. None when it is in no worktree of it. */
export function worktreeAround(folder: string, project: string): string | undefined {
  const here = nearest(outsideSubmodules(folder));
  const main = here === undefined ? undefined : inMain(here);
  return main !== undefined && relative(main, project) === '' ? here : undefined;
}
