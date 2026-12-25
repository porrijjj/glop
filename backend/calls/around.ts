import { Refused } from '#backend/cache/refused.ts';
import type { Installed } from '#backend/cache/from.ts';
import { projectAround } from '#backend/files/around.ts';
import { isProject } from '#backend/files/look.ts';
import { Here } from './here.ts';

/** Only the project that a folder is in, or the one that is `named` instead. */
export function hereAround(
  folder: string,
  named: string | undefined,
  installed: Installed,
  home: string,
): { readonly here: Here; readonly project: string } {
  if (named !== undefined && !isProject(named)) throw new Refused(`There is no project in ${named}`);
  const found = named ?? projectAround(folder);
  if (found === undefined) throw new Refused('There is no project around here. Go to one, or name its folder');
  return { here: new Here([{ id: found, folder: found }], installed, home), project: found };
}
