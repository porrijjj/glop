/** Changes a project where it is kept, and says what it needs right before that. */
import type { Line } from '#backend/files/turn.ts';
import { change, type Options, type Work } from '#backend/files/save.ts';
import { neededBy, type Wanted } from '#backend/files/needs.ts';
import { storageOf } from './storage-of.ts';

/** The same as `change`, for the project in this folder. */
export const changeAt = <Of>(folder: string, work: Work<Of>, line: Line, options?: Options): Promise<Of> =>
  change({ root: folder, asks: storageOf(folder) }, work, line, options);

/** Which extensions it needs, by its own file as it is right now. */
export const needsAt = (folder: string): Promise<readonly Wanted[]> => neededBy(storageOf(folder));
