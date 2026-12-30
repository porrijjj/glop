/** Tells what is at the place of a folder, however somebody wrote it. */
import { lstatSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Spot } from '#backend/files/asked-for.ts';
import { realPlace } from '#backend/files/inside.ts';
import { HOME, isIn } from '#backend/files/places.ts';
import { foldersTo, isOthers, isSkipped, rowsIn } from './walk.ts';

const rowAt = (file: string) => lstatSync(file, { throwIfNoEntry: false });

const isListed = (root: string, folder: string): boolean =>
  !isIn(folder.toLowerCase(), HOME) &&
  !isSkipped(folder) &&
  !foldersTo(folder).some((one) => {
    const rows = rowsIn(join(root, one));
    return typeof rows === 'object' && isOthers(root, one, rows);
  });

function spotAt(root: string, folder: string): Spot {
  const other = foldersTo(folder).find((one) => rowAt(join(root, one))?.isDirectory() === false);
  return {
    isThere: statSync(join(root, folder), { throwIfNoEntry: false }) !== undefined,
    other,
    isLink: other !== undefined && rowAt(join(root, other))?.isSymbolicLink() === true,
    isListed: other === undefined && isListed(root, realPlace(root, folder)),
  };
}

/** It is only ever asked for one or two, so that takes no more than a moment. */
export const spotsAt = (root: string, folders: readonly string[]): Promise<ReadonlyMap<string, Spot>> =>
  Promise.try(() => new Map(folders.map((folder) => [folder, spotAt(root, folder)])));
