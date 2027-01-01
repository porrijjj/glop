import { Outside } from './outside.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Finds } from '#backend/cache/from.ts';
import { projectAround } from '#backend/files/around.ts';
import { knownOn } from '#backend/files/known.ts';
import { isProject } from '#backend/files/around.ts';
import { hostFor } from '#calls/shapes/record-link.ts';
import { inTerminal } from '#backend/rules/sentence.ts';
import { Here } from './here.ts';

type HereOptions = NonNullable<ConstructorParameters<typeof Here>[3]>;

export { worktreeAround } from '#backend/files/around.ts';

/** The project that a folder is in, or the one that is `named` instead. */
export function projectFrom(folder: string, named?: string): string | undefined {
  if (named !== undefined && !isProject(named)) throw new Refused(`No Glopper project found in ${named}`);
  return named ?? projectAround(folder);
}

/** The folder of the project that a record link names. */
export function folderLinked(home: string, project: string): string {
  const { saved, why } = knownOn(home);
  const found = saved.filter(({ id, folder }) => hostFor(id) === project && isProject(folder));
  const [first, ...others] = found;
  if (!first)
    throw new Refused(
      why ?? `Project ${project} not found on this computer. If you have it, pass its folder with --project`,
    );
  if (others.length === 0) return first.folder;
  const folders = found.map(({ folder }) => folder).join(' or ');
  throw new Refused(`${project} matches ${found.length} projects. Specify one with --project: ${folders}`);
}

/** Refuses when somebody asks for something in a project and is in none. */
export function needed(project: string | undefined): string {
  if (project === undefined)
    throw new Refused('No Glopper project found here. Move into one, pass its folder, or create one with glopper init');
  return project;
}

/** Only this project, or none, for a command. `world` is how it gets something from GitHub, and `asksOther` can spare it a look at every file. */
export const hereWith = (
  project: string | undefined,
  finds: Finds,
  home: string,
  world: ConstructorParameters<typeof Outside>[0],
  asksOther: NonNullable<HereOptions['asksOther']>,
): Here =>
  new Here(project === undefined ? [] : [{ id: project, folder: project }], finds, home, {
    say: inTerminal,
    outside: new Outside(world),
    asksOther,
  });
