/** Finds the files that a fork can name besides its own: those of the stages that it has from other work. */
import { nameOfOther } from '#backend/rules/files.ts';
import { hadBelow } from '#backend/rules/fork.ts';
import { eitherOf } from '#backend/rules/lists.ts';
import type { CurrentStaged } from './current.ts';
import type { SavedStaged } from './read.ts';
import { NotSaved } from './write.ts';

const placeIn = (folder: string, path: string) => (folder === '' ? path : `${folder}/${path}`);

/** The record whose files somebody says something about. */
export interface Its extends Pick<CurrentStaged, 'work' | 'ever'> {
  readonly saved: SavedStaged;
}

/** The path of a file that the record has, or had. `more` are those that it gets right now. */
export function ownListed({ saved, ever }: Its, place: string, more: readonly string[] = []): string | undefined {
  const start = `${saved.folder ?? ''}/`;
  const own = place.startsWith(start) ? place.slice(start.length) : place;
  return [place, own].find((path) => ever.paths.has(path) || more.includes(path));
}

/**
 * A file from below, with whose it is. None for any other. By its path from the folder of the project it is always that one.
 * By the path in the folder of its work it has to be the only one below.
 */
export function fileBelow({ work }: Its, place: string): string | undefined {
  const all = hadBelow(work).flatMap(({ id, folder, paths }) =>
    paths.map((path) => ({ path, place: placeIn(folder, path), name: nameOfOther(id, path) })),
  );
  const inFull = all.find((one) => one.place === place);
  if (inFull) return inFull.name;
  const [found, ...others] = all.filter(({ path }) => path === place);
  if (found && others.length > 0)
    throw new NotSaved(`${place} is in several origins. Use ${eitherOf([found, ...others].map((one) => one.place))}`);
  return found?.name;
}
