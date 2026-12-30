/** Finds the files that a fork can name besides its own: those of the stages that it has from other work. */
import { type Had, hadBelow } from '#backend/rules/fork.ts';
import type { StagedWork } from '#backend/rules/shapes.ts';
import { hasFile } from './file-at.ts';
import type { SavedStaged } from './read.ts';
import { NotSaved } from './write.ts';

const placeIn = (folder: string, path: string) => (folder === '' ? path : `${folder}/${path}`);

/** Its path where one of these has it. Somebody can also name it from the folder of the project. */
function pathOf(place: string, { folder, paths }: Had): string | undefined {
  if (folder !== '' && place.startsWith(`${folder}/`)) {
    const path = place.slice(folder.length + 1);
    if (paths.includes(path)) return path;
  }
  return paths.includes(place) ? place : undefined;
}

/**
 * The path of a file from below. None for any other, and for one that is in the folder of the fork too, unless somebody named
 * the other one with its folder: then nobody could tell later which of the two was meant.
 */
export function pathBelow(
  { folder = '', text }: SavedStaged,
  work: Pick<StagedWork, 'forked_from'>,
  place: string,
  root: string,
): string | undefined {
  const [path] = hadBelow(work).flatMap((had) => pathOf(place, had) ?? []);
  if (path === undefined || !hasFile(root, placeIn(folder, path))) return path;
  if (path === place) return undefined;
  throw new NotSaved(`${text.name} also has a file ${path}; rename it before listing ${place} as a source`);
}
