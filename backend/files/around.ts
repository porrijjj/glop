import { dirname } from 'node:path';
import { inMainCopy, outsideSubmodules } from './git.ts';
import { isProject } from './look.ts';

/**
 * The project that a folder is in. From a worktree it is the same project in the main copy, so whatever somebody does there
 * shows at once for everybody.
 */
export function projectAround(folder: string): string | undefined {
  const from = outsideSubmodules(folder);
  const search = (here: string): string | undefined => {
    if (isProject(here)) {
      const main = inMainCopy(here);
      return main !== undefined && isProject(main) ? main : here;
    }
    const above = dirname(here);
    return above === here ? undefined : search(above);
  };
  return search(from);
}
