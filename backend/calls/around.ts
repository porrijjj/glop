import { Refused } from '#backend/cache/refused.ts';
import type { Installed } from '#backend/cache/from.ts';
import { projectAround } from '#backend/files/around.ts';
import { isProject } from '#backend/files/look.ts';
import { Here } from './here.ts';

export { worktreeAround } from '#backend/files/around.ts';

/** The project that a folder is in, or the one that is `named` instead. */
export function projectFrom(folder: string, named: string | undefined): string | undefined {
  if (named !== undefined && !isProject(named)) throw new Refused(`There is no project in ${named}`);
  return named ?? projectAround(folder);
}

/** Refuses when somebody asks for something in a project and is in none. */
export function needed(project: string | undefined): string {
  if (project === undefined)
    throw new Refused('There is no project around here. Go to one, name its folder, or make one with glop init');
  return project;
}

/** Only this project, or none. */
export const hereWith = (project: string | undefined, installed: Installed, home: string): Here =>
  new Here(project === undefined ? [] : [{ id: project, folder: project }], installed, home);
