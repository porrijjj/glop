import { type Below, belowHere } from '#backend/files/below.ts';
import type { Kept } from './kept.ts';

function filesOf(kept: Kept, folder: string, inside = ''): readonly string[] {
  const rows = kept.rows(`${folder}/${inside}`.slice(0, -1));
  if (typeof rows !== 'object') return [];
  const here = belowHere(inside, rows);
  return [...here.files, ...here.folders.flatMap((next) => filesOf(kept, folder, next))];
}

/** What belongs to each of these folders. */
export const below = (kept: Kept, folders: readonly string[]): ReadonlyMap<string, Below> =>
  new Map(folders.filter((folder) => kept.isFolder(folder)).map((folder) => [folder, filesOf(kept, folder)]));
