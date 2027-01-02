/** Changes a project where it is kept, and says what it needs right before that. */
import type { Line } from '#backend/files/turn.ts';
import { change, type Options, type Work } from '#backend/files/save.ts';
import { neededBy, type Wanted } from '#backend/files/needs.ts';
import { Folders } from '#backend/files/folders.ts';
import type { Outside } from '#backend/files/outside.ts';
import { withBrought } from './brought.ts';
import { storageOf } from './storage-of.ts';

/** What keeps the files of a project, with those outside of it that somebody names meanwhile. */
function storageWith(folder: string, outside: Outside) {
  const storage = storageOf(folder);
  return { ...storage, ...withBrought(storage, { find: (place) => new Folders([], outside.all).find(place) }) };
}

interface Changing extends Options {
  readonly outside?: Outside | undefined;
}

/** The same as `change`, for the project in this folder. */
export const changeAt = <Of>(
  folder: string,
  work: Work<Of>,
  line: Line,
  { outside, ...options }: Changing = {},
): Promise<Of> =>
  change(
    { root: folder, asks: outside ? storageWith(folder, outside) : storageOf(folder), outside },
    work,
    line,
    options,
  );

/** Which extensions it needs, by its own file as it is right now. */
export const needsAt = (folder: string): Promise<readonly Wanted[]> => neededBy(storageOf(folder));
